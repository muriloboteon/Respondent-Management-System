import type { ColumnOrderState, ColumnPinningState, ColumnVisibilityState, SortingState } from '@tanstack/react-table'
import { activeConditions, cloneCondition, conditionsKey, type Condition, type Mode } from '../filters/filters'
import { hasProperty } from '../filters/properties'
import { getCustomColumns, isCustomColumnId } from '../table/customColumns'
import { columns } from '../table/respondentsTable'

/* ---------- What a view stores ---------- */

/**
 * A named, reusable setup of the table. Column widths are not part of it: they are remembered
 * per user on their own (see columnSizingStorage), and the search box stays out too.
 */
export interface ViewState {
  conditions: Condition[]
  columnVisibility: ColumnVisibilityState
  /** Empty keeps the definition order. */
  columnOrder: ColumnOrderState
  columnPinning: ColumnPinningState
  sorting: SortingState
}

export interface SavedView {
  id: string
  name: string
  /** What the view is for, shown under its name in the list. */
  description?: string
  state: ViewState
}

/** Respondent is always pinned first; people can pin more columns after it. */
export const DEFAULT_COLUMN_PINNING: ColumnPinningState = { start: ['respondent'], end: [] }
export const DEFAULT_SORTING: SortingState = [{ id: 'respondent', desc: false }]

/** The table as it first opens: the starting point without a view. */
export const DEFAULT_VIEW_STATE: ViewState = {
  conditions: [],
  columnVisibility: {},
  columnOrder: [],
  columnPinning: DEFAULT_COLUMN_PINNING,
  sorting: DEFAULT_SORTING,
}

export const VIEW_NAME_MAX = 60
export const VIEW_DESCRIPTION_MAX = 200
/** The table without a view: always everyone, and the first in the list of views. */
export const NO_VIEW_NAME = 'All respondents'

/* ---------- Comparing setups ---------- */

const BUILT_IN_IDS: string[] = (columns as readonly { id?: string }[]).flatMap((c) => (c.id ? [c.id] : []))
const BUILT_IN = new Set(BUILT_IN_IDS)
/** Every column, the ones people added (see customColumns) last. */
const columnIds = () => [...BUILT_IN_IDS, ...getCustomColumns().map((c) => c.id)]
const isKnownColumn = (id: string) => BUILT_IN.has(id) || isCustomColumnId(id)

/** The order as drawn: known ids in the stored order, then any column it leaves out, in definition order. */
function fullOrder(order: ColumnOrderState) {
  const known = order.filter(isKnownColumn)
  return [...known, ...columnIds().filter((id) => !known.includes(id))]
}

/**
 * Columns added after people could save a column order, with the column each one follows. A saved
 * order without them would draw them last; they go in their place instead.
 */
const ADDED_COLUMNS: Array<[id: string, after: string]> = [['qualification', 'respondent'], ['pid', 'respondent'], ['prework', 'consent'], ['screener', 'pid']]

function withAddedColumns(order: string[]) {
  const out = [...order]
  for (const [id, after] of ADDED_COLUMNS) {
    // Without the column it follows, the order leaves it to fullOrder (drawn after the stored ones).
    if (out.includes(id) || !out.includes(after)) continue
    out.splice(out.indexOf(after) + 1, 0, id)
  }
  return out
}

/**
 * What the columns look like, so two states that draw the same table compare equal: hidden ones as a
 * set, the order of the unpinned columns (pinned ones follow the pinning), and the sort.
 */
function columnsKey(s: ViewState) {
  // Without columns deleted since, which the view may still list
  const pinned = s.columnPinning.start.filter(isKnownColumn)
  return JSON.stringify([
    columnIds().filter((id) => s.columnVisibility[id] === false),
    fullOrder(s.columnOrder).filter((id) => !pinned.includes(id)),
    pinned,
    s.sorting.map((x) => [x.id, x.desc]),
  ])
}

/**
 * Which parts of two setups differ: the filters (compared without ids or value order), and the columns
 * with their sort. Each has its own button in the toolbar, which marks its changes.
 */
export const viewChanges = (a: ViewState, b: ViewState) => ({
  filters: conditionsKey(a.conditions) !== conditionsKey(b.conditions),
  columns: columnsKey(a) !== columnsKey(b),
})

/* ---------- Describing setups (the form that creates a view) ---------- */

const COLUMN_LABELS = new Map(
  (columns as readonly { id?: string; header?: unknown }[]).flatMap((c) => (c.id ? [[c.id, String(c.header ?? c.id)] as const] : [])),
)
const columnLabel = (id: string) => COLUMN_LABELS.get(id) ?? getCustomColumns().find((c) => c.id === id)?.label ?? id

/** The columns a setup shows, in the order they are drawn: the pinned ones first. */
export function shownColumns(s: ViewState) {
  const pinned = s.columnPinning.start.filter(isKnownColumn)
  return [...pinned, ...fullOrder(s.columnOrder).filter((id) => !pinned.includes(id))]
    .filter((id) => s.columnVisibility[id] !== false)
    .map((id) => ({ id, label: columnLabel(id) }))
}

/** A copy to store: only filters that do something, nothing shared with the live table state. */
export function snapshot(s: ViewState): ViewState {
  return {
    conditions: activeConditions(s.conditions).map((c) => ({ ...c, values: [...c.values] })),
    columnVisibility: { ...s.columnVisibility },
    columnOrder: [...s.columnOrder],
    columnPinning: { start: [...s.columnPinning.start], end: [...s.columnPinning.end] },
    sorting: s.sorting.map((x) => ({ ...x })),
  }
}

/** A copy to apply to the table: filters get fresh ids, so they never clash with ones on screen. */
export function forTable(s: ViewState): ViewState {
  const copy = snapshot(s)
  return { ...copy, conditions: copy.conditions.map(cloneCondition) }
}

/* ---------- Reading stored setups ---------- */

const MODES: readonly Mode[] = ['is', 'is_not', 'contains', 'not_contains', 'in_last', 'before', 'after', 'between', 'not_set']
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')

function parseCondition(v: unknown): Condition | null {
  if (!isObject(v) || typeof v.prop !== 'string' || !hasProperty(v.prop)) return null
  if (!MODES.includes(v.mode as Mode) || !isStringList(v.values)) return null
  return { id: typeof v.id === 'string' ? v.id : '', prop: v.prop, mode: v.mode as Mode, values: v.values }
}

/**
 * A stored setup, cleaned up for the current table: unknown columns and filter properties are
 * dropped, and anything malformed falls back to the default. Null when it isn't a setup at all.
 */
export function parseViewState(v: unknown): ViewState | null {
  if (!isObject(v)) return null
  const conditions = Array.isArray(v.conditions) ? v.conditions.map(parseCondition).filter((c): c is Condition => c !== null) : []
  const columnVisibility: ColumnVisibilityState = {}
  if (isObject(v.columnVisibility)) {
    for (const [id, shown] of Object.entries(v.columnVisibility)) {
      if (isKnownColumn(id) && typeof shown === 'boolean') columnVisibility[id] = shown
    }
  }
  // An empty order is the default one; a stored one gets the columns added since in their place.
  const stored = isStringList(v.columnOrder) ? v.columnOrder.filter(isKnownColumn) : []
  const columnOrder = stored.length ? withAddedColumns(stored) : []
  const pinning = isObject(v.columnPinning) && isStringList(v.columnPinning.start) ? v.columnPinning.start.filter(isKnownColumn) : []
  const columnPinning = { start: ['respondent', ...pinning.filter((id) => id !== 'respondent')], end: [] }
  const sorting = Array.isArray(v.sorting)
    ? v.sorting.filter((x): x is { id: string; desc: boolean } => isObject(x) && typeof x.id === 'string' && isKnownColumn(x.id) && typeof x.desc === 'boolean')
    : []
  return {
    conditions,
    columnVisibility,
    columnOrder,
    columnPinning,
    sorting: sorting.length ? sorting.slice(0, 1).map(({ id, desc }) => ({ id, desc })) : DEFAULT_SORTING,
  }
}

export function parseSavedView(v: unknown): SavedView | null {
  if (!isObject(v) || typeof v.id !== 'string' || typeof v.name !== 'string') return null
  const state = parseViewState(v.state)
  const description = typeof v.description === 'string' && v.description ? { description: v.description } : null
  return state ? { id: v.id, name: v.name, ...description, state } : null
}

/* ---------- Names ---------- */

const nameKey = (name: string) => name.trim().toLocaleLowerCase()

/** The inline error for a view name, or null when it can be used. `exceptId`: the view being edited. */
export function viewNameError(name: string, views: SavedView[], exceptId?: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Enter a name for the view.'
  if (trimmed.length > VIEW_NAME_MAX) return `Use ${VIEW_NAME_MAX} characters or fewer.`
  if (nameKey(trimmed) === nameKey(NO_VIEW_NAME) || views.some((v) => v.id !== exceptId && nameKey(v.name) === nameKey(trimmed))) return 'A view with this name already exists.'
  return null
}

export const newViewId = () => `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
