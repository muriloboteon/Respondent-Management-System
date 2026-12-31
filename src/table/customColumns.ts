import { useSyncExternalStore } from 'react'
import { FIRST_SCREENER_COLUMN_IDS, SCREENER_COLUMNS } from './screener'

/**
 * Columns people add to the table themselves (the "+" at the end of the header): a name and
 * whether it holds personal data (PII). Cells take free text.
 * The sample screeners' questions are here too, one column each, added on the first visit.
 * The column menu edits (name and PII) or deletes them.
 * The list is kept in localStorage, so views, widths and filters that use these columns survive a reload.
 */
export interface CustomColumnDef {
  /** "custom-…": never clashes with the built-in column ids. */
  id: string
  label: string
  /** Personally identifiable information: marked in the header, hidden while PII is limited. */
  pii: boolean
}

export const CUSTOM_COLUMN_NAME_MAX = 1024
/** Longest value a custom column's cell takes. */
export const CUSTOM_VALUE_MAX = 255

const STORAGE_KEY = 'respondent-hub:drawer-2:custom-columns:v1'
/** Ids of the sample screeners' columns already added, so one that is deleted stays deleted. */
const SCREENER_ADDED_KEY = 'respondent-hub:drawer-2:screener-columns:v1'
const ID_PREFIX = 'custom-'

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function load(): CustomColumnDef[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (!Array.isArray(stored)) return []
    return stored.flatMap((c) =>
      isObject(c) && typeof c.id === 'string' && c.id.startsWith(ID_PREFIX) && typeof c.label === 'string' && c.label.trim()
        ? [{ id: c.id, label: c.label.trim().slice(0, CUSTOM_COLUMN_NAME_MAX), pii: c.pii !== false }]
        : [],
    )
  } catch {
    return []
  }
}

let current: CustomColumnDef[] = load()
const listeners = new Set<() => void>()
addScreenerColumns()

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  } catch {
    // Storage can be unavailable (private mode, blocked site data); the columns then last for the session only.
  }
}

function addScreenerColumns() {
  let added: string[] = []
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(SCREENER_ADDED_KEY) ?? 'null')
    // It was `true` while there was a single screener.
    added = Array.isArray(stored) ? stored : stored === true ? FIRST_SCREENER_COLUMN_IDS : []
    localStorage.setItem(SCREENER_ADDED_KEY, JSON.stringify(SCREENER_COLUMNS.map((c) => c.id)))
  } catch {
    // Without storage nothing is remembered, so they are added on every visit.
  }
  const names = current.map((c) => c.label)
  const fresh = SCREENER_COLUMNS.filter((c) => !added.includes(c.id) && !isColumnNameTaken(c.label, names))
  if (!fresh.length) return
  // The screeners' columns first, in their order, then the ones people added.
  const samples = SCREENER_COLUMNS.flatMap((c) => current.find((x) => x.id === c.id) ?? fresh.find((x) => x.id === c.id) ?? [])
  current = [...samples, ...current.filter((c) => !samples.includes(c))]
  save()
}

export const getCustomColumns = (): readonly CustomColumnDef[] => current

export const isCustomColumnId = (id: string) => current.some((c) => c.id === id)

/** Adds a column at the end of the table and returns it. */
export function addCustomColumn(label: string, pii: boolean): CustomColumnDef {
  const column: CustomColumnDef = {
    id: `${ID_PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    label: label.trim(),
    pii,
  }
  update([...current, column])
  return column
}

/** Changes a column's name and PII; the id stays, so views, filters, widths and values keep working. */
export function editCustomColumn(id: string, label: string, pii: boolean) {
  update(current.map((c) => (c.id === id ? { ...c, label: label.trim(), pii } : c)))
}

export function removeCustomColumn(id: string) {
  update(current.filter((c) => c.id !== id))
}

function update(next: CustomColumnDef[]) {
  current = next
  save()
  listeners.forEach((l) => l())
}

/** The custom columns, re-rendering when one is added. */
export function useCustomColumns() {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    getCustomColumns,
  )
}

export const DUPLICATE_COLUMN_NAME = 'A column with this name already exists.'

/** Another column already has this name: compared trimmed, ignoring case. `taken`: the names of the table's columns. */
export function isColumnNameTaken(name: string, taken: readonly string[]) {
  const key = name.trim().toLocaleLowerCase()
  return key !== '' && taken.some((t) => t.trim().toLocaleLowerCase() === key)
}

/** The inline error for a new column's name, or null when it can be used. `taken`: the names of the table's columns. */
export function customColumnNameError(name: string, taken: readonly string[]): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Enter a name for the column.'
  if (trimmed.length > CUSTOM_COLUMN_NAME_MAX) return `Use ${CUSTOM_COLUMN_NAME_MAX.toLocaleString('en-US')} characters or fewer.`
  if (isColumnNameTaken(trimmed, taken)) return DUPLICATE_COLUMN_NAME
  return null
}
