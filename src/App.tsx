import {
  functionalUpdate,
  useTable,
  type ColumnOrderState,
  type ColumnPinningState,
  type ColumnSizingState,
  type ColumnVisibilityState,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, TooltipProvider } from '@discuss-ds/ui'
import { navigateFromSidebar, useRoute } from './study/router'
import { StudyApp } from './study/StudyApp'
import { Toast, type ToastMessage } from './components/Toast'
import { loadInitialSetup, useSavedViews } from './views/useSavedViews'
import { DEFAULT_VIEW_STATE, snapshot, type SavedView, type ViewState } from './views/views'
import { useScenario, type ScenarioId } from './prototype/scenarios'
import { LONG_LIST_PROP, filterStateOf } from './prototype/filterStates'
import { STUDIES_RESPONDENT, studiesStateOf } from './prototype/studiesStates'
import { useFilterVersion } from './prototype/filterVersion'
import { useBulkEditVersion } from './prototype/bulkEditVersion'
import { useViewsVersion } from './prototype/viewsVersion'
import { inRelease, useRelease } from './prototype/release'
import { TEST_MODE } from './prototype/testMode'
import { PROTOTYPE_DRAWER_W, PrototypeStatesDrawer } from './prototype/PrototypeStates'
import { NoResultsOverlay } from './components/EmptyStates'
import { ConsentFormPage } from './components/ConsentFormPage'
import { DETAIL_MAX_W, DETAIL_MIN_W, DetailPanel, type DetailTab } from './components/DetailPanel'
import { Icon } from './components/Icon'
import { PasteImportDialog } from './components/PasteImportDialog'
import { PasteIssuesDialog } from './components/PasteIssuesDialog'
import { checkRows, createRespondents, fieldForColumn, readEntryPaste, type Mapping } from './import/spreadsheetPaste'
import { FloatingMenu, type MenuItem } from './components/FloatingMenu'
import { FILTER_DEFAULT_W, FILTER_MAX_W, FILTER_MIN_W, FilterPanel } from './components/FilterPanel'
import { chipText } from './components/FilterChips'
import { ADD_FILTER_ANCHOR, FILTERS_ANCHOR, FilterPopover, filterChipAnchor, filterMarkAnchor, type FilterPopoverTarget } from './components/FilterPopover'
import { ListHeader, type Tool } from './components/ListHeader'
import { ColumnsPanel } from './components/ColumnsPanel'
import { SidePanel } from './components/SidePanel'
import { OrgRail } from './components/OrgRail'
import { ProjectSidebar } from './components/ProjectSidebar'
import { AppHeader, WithTooltip } from './components/AppHeader'
import { RespondentsTable } from './components/RespondentsTable'
import { ADD_COLUMN_ANCHOR, NewColumnPopover } from './components/NewColumnPopover'
import { addCustomColumn, editCustomColumn, removeCustomColumn, useCustomColumns } from './table/customColumns'
import { ConfirmDialog } from './components/ConfirmDialog'
import { anchorFor } from './components/FloatingMenu'
import { ENTRY_ROW_ID } from './components/EntryRow'
import { focusCell, gridTabStop } from './components/gridCells'
import { ViewOnlyBadge } from './components/ViewOnlyBadge'
import { RemoveConfirm } from './components/RemoveConfirm'
import { BulkActions } from './components/BulkActions'
import { BulkEditPopover } from './components/BulkEditPopover'
import { SelfCaptureHistoryDialog } from './components/SelfCaptureHistoryDialog'
import { TechCheckDialog } from './components/TechCheckDialog'
import { ASSIGN_ITEMS, withInterviewSessions } from './components/respondentActions'
import { TOTAL_RESPONDENTS, projectCount, respondents, type InterviewSession, type Respondent } from '@data/respondents'
import {
  EMPTY_FILTERS,
  activeMetric,
  activeConditions,
  filtersKey,
  matchesFilters,
  metricConditions,
  newCondition,
  type Filters,
  searchTerms,
} from './filters/filters'
import { getProperty, propertyForColumn } from './filters/properties'
import { applyInterpretation, changesSomething, interpret, interpretationNotes, type AiNote } from './filters/aiFilters'
import type { AiFailure } from './components/AiSearch'
import { MetricStrip } from './components/MetricStrip'
import { FEATURES } from './features'
import { useStoredState } from './hooks/useStoredState'
import { moveColumn, shownNeighbour } from './table/columnOrder'
import { SCREENER_COLUMNS, withScreenerAnswers } from './table/screener'
import { DEFAULT_COLUMN_SIZING, isDefaultColumnSizing, loadColumnSizing, saveColumnSizing } from './table/columnSizingStorage'
import { withFilteredWidths } from './table/filteredWidths'
import {
  PINNED_WIDTH_SHARE,
  columns,
  features,
  respondentFilter,
  withCustomColumns,
  withTrailing,
  type MenuState,
  type RecordingKind,
} from './table/respondentsTable'
import { bulkFieldsFor } from './table/bulkFields'
import { inHeldOrder, useHeldOrder } from './table/heldOrder'
import { useBulkEdit } from './table/useBulkEdit'

/** True when a paste lands somewhere that should keep its normal paste behaviour. */
function isEditableTarget(target: EventTarget | null) {
  return target instanceof Element && target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], dialog') !== null
}

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean'
const fmtCount = (n: number) => n.toLocaleString('en-US')
/**
 * Width the table can't use: the left navigation (org rail, plus the project sidebar when open;
 * matches --nav-w in app.css) and the prototype states drawer when open.
 */
const sideTaken = (projectNavOpen: boolean, statesOpen: boolean) => 72 + (projectNavOpen ? 240 : 0) + (statesOpen ? PROTOTYPE_DRAWER_W : 0)
/** Keeps a docked panel within its limits and leaves room for the table beside the navigation and drawer. */
const clampPanelWidth = (w: number, min: number, max: number, taken: number) =>
  Math.round(Math.max(min, Math.min(w, max, window.innerWidth - taken - 640)))
const clampDetailWidth = (w: number, taken: number) => clampPanelWidth(w, DETAIL_MIN_W, DETAIL_MAX_W, taken)
const clampFilterWidth = (w: number, taken: number) => clampPanelWidth(w, FILTER_MIN_W, FILTER_MAX_W, taken)

/* ---------- Prototype states (see prototype/scenarios.ts) ---------- */

/** "Empty view": a saved view whose filters match no one in the sample (neither repeat respondent is a backup). */
const EMPTY_VIEW: SavedView = {
  id: 'prototype-empty-view',
  name: 'Repeat respondents, backup',
  state: { ...DEFAULT_VIEW_STATE, conditions: [newCondition('prior', ['true']), newCondition('role', ['Backup'])] },
}
const EMPTY_VIEW_LIST = [EMPTY_VIEW]
/** "Many views": enough that they don't fit as tabs, one of them with a long name. */
const MANY_VIEWS: SavedView[] = [
  { name: 'Female participants', conditions: [newCondition('gender', ['Female'])] },
  { name: 'Male participants', conditions: [newCondition('gender', ['Male'])] },
  { name: 'Consent signed', conditions: [newCondition('consent', ['Signed'])] },
  { name: 'Brazil and United Kingdom', conditions: [newCondition('country', ['Brazil', 'United Kingdom'])] },
  { name: 'Backup respondents', conditions: [newCondition('role', ['Backup'])] },
  { name: 'Tech check attempted', conditions: [newCondition('tech', ['Attempted'])] },
  { name: 'Repeat respondents', conditions: [newCondition('prior', ['true'])] },
  { name: 'Added in the last year, panel recruit, consent signed', conditions: [newCondition('addedOn', ['365']), newCondition('source', ['Panel Recruit']), newCondition('consent', ['Signed'])] },
  { name: 'Aged 55 or older', conditions: [newCondition('age', ['55+'])] },
].map(({ name, conditions }, i) => ({ id: `prototype-view-${i}`, name, state: { ...DEFAULT_VIEW_STATE, conditions } }))
const EXTRA_VIEWS: Partial<Record<ScenarioId, SavedView[]>> = { 'empty-view': EMPTY_VIEW_LIST, 'views-many': MANY_VIEWS }
/** "No results": a search that matches no one. */
const NO_MATCH_QUERY = 'Zara Whitfield'
/** "No segments": the table with only its standard columns (no segments). */
const isSegmentColumn = (id: string) => columns.some((c) => c.id === id && c.meta?.kind === 'seg')
const SCREENER_COLUMN_IDS = new Set(SCREENER_COLUMNS.map((c) => c.id))
const STANDARD_COLUMNS = columns.filter((c) => !isSegmentColumn(c.id!))
/** "Loading, then loaded": how long the skeleton rows stay. */
const LOADING_MS = 2500

/** What a prototype state replaced, put back when another state is picked. */
type ScenarioStash = {
  id: ScenarioId
  data?: Respondent[]
  query?: string
  view?: { id: string | null; state: ViewState }
}

/**
 * The page follows the hash (study/router.ts): Overview has its own pages, and
 * everything else is the Respondents page as it was.
 */
export function App() {
  const route = useRoute()
  // A document, without the app around it
  if (route.name === 'consent') return <ConsentFormPage respondentId={route.respondent} formId={route.form} />
  return route.name === 'respondents' ? (
    <RespondentsPage />
  ) : (
    <StudyApp route={route} />
  )
}

function RespondentsPage() {
  const scenario = useScenario()
  const stash = useRef<ScenarioStash | null>(null)
  // The release on view (Prototype states): V1 leaves out the details drawer, bulk actions and saved views.
  const release = useRelease()
  const hasDetails = inRelease('respondentDetails', release)
  const hasBulkActions = inRelease('bulkActions', release)
  const hasExport = inRelease('exportCsv', release)
  const [data, setData] = useState<Respondent[]>(() => respondents.map(withScreenerAnswers))
  /** Clipboard text for the paste dialog: null when closed, '' when opened from the button. */
  const [pasteText, setPasteText] = useState<string | null>(null)
  const [lastAdded, setLastAdded] = useState<{ ids: string[]; hidden: number } | null>(null)
  /** Rows pasted in the entry row that have issues, waiting in the dialog: nothing is added yet. */
  const [pasteIssues, setPasteIssues] = useState<{ rows: string[][]; mapping: Mapping; labels: string[] } | null>(null)
  /** Respondents added since the sort last changed: they stay at the end of the table, above the entry row. */
  const [trailing, setTrailing] = useState<string[]>([])
  /** Respondent ids by email (trimmed, lowercase), for the duplicate check. */
  const emailOwners = useMemo(() => {
    const owners = new Map<string, string[]>()
    for (const r of data) {
      const key = r.email?.trim().toLowerCase()
      if (key) owners.set(key, [...(owners.get(key) ?? []), r.id])
    }
    return owners
  }, [data])
  /** The view open when the page was left, or the table without a view as the user last left it. */
  const [initialSetup] = useState(loadInitialSetup)
  const [filters, setFilters] = useState<Filters>({ query: '', conditions: initialSetup.state.conditions })
  /**
   * Rows edited since the filters or the search last changed. They stay in view even when the new value no
   * longer matches, as in AG Grid and Excel: a row that leaves mid-edit takes the user's place with it.
   */
  const filterKey = filtersKey(filters)
  const [kept, setKept] = useState<{ key: string; ids: ReadonlySet<string> }>({ key: filterKey, ids: new Set() })
  if (kept.key !== filterKey) setKept({ key: filterKey, ids: new Set() })
  const tableFilters = useMemo(() => ({ ...filters, kept: kept.ids }), [filters, kept])
  /** Changes respondents, keeping the ones in view where they are (see `kept` and heldOrder.ts). */
  const editRespondents = (ids: readonly string[], change: (r: Respondent) => Partial<Respondent>) => {
    const edited = new Set(ids)
    const inView = data.filter((r) => edited.has(r.id) && matchesFilters(r, filters)).map((r) => r.id)
    if (inView.length) setKept((k) => ({ ...k, ids: new Set([...k.ids, ...inView]) }))
    holdOrder(order)
    setData((prev) => prev.map((r) => {
      if (!edited.has(r.id)) return r
      const patch = change(r)
      // The invite is for one interview: another one starts with none sent
      const moved = patch.interviews && patch.interviews[0] !== r.interviews?.[0]
      return { ...r, ...patch, ...(moved && { invite: undefined }) }
    }))
  }
  /** The table is scrolled away from its top, so the metric strip condenses. */
  const [tableScrolled, setTableScrolled] = useState(false)
  // Filters, sorting, visible columns, order and pinning make up a view (see views/views.ts);
  // column widths are remembered on their own and are never part of it.
  const [sorting, setSorting] = useState<SortingState>(initialSetup.state.sorting)
  const [heldOrder, holdOrder] = useHeldOrder(JSON.stringify([filterKey, sorting]))
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>(initialSetup.state.columnVisibility)
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>(loadColumnSizing)
  /** Respondent is always pinned first; people can pin more columns after it from the column menu. */
  const [columnPinning, setColumnPinning] = useState<ColumnPinningState>(initialSetup.state.columnPinning)
  /** Empty keeps the definition order; ids no longer in the table are skipped and new columns go last. */
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>(initialSetup.state.columnOrder)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const notify = (text: string, action?: ToastMessage['action'], plain?: boolean) => setToast({ id: Date.now(), text, action, plain })
  /**
   * A pick in the Interviews submenu. Respondents are in one session at most: one respondent already
   * in the session is taken out of it; otherwise it replaces the session of everyone picked.
   */
  const pickInterview = (ids: string[], session: InterviewSession) => {
    const single = ids.length === 1 ? data.find((r) => r.id === ids[0]) : undefined
    const remove = !!single?.interviews?.includes(session.id)
    editRespondents(ids, () => ({ interviews: remove ? [] : [session.id] }))
    const who = single?.name ?? `${ids.length} respondents`
    notify(remove ? `${who} removed from ${session.name}` : `${who} added to ${session.name}`)
  }
  /** "Filter with AI" is reading a description (simulated, see filters/aiFilters). */
  const [aiBusy, setAiBusy] = useState(false)
  /** The last description gave no filters (explained under the search field). */
  const [aiFailure, setAiFailure] = useState<AiFailure | null>(null)
  /** What the AI couldn't use from the last description it applied (note chips). */
  const [aiNotes, setAiNotes] = useState<AiNote[]>([])
  const filtersRef = useRef(filters)
  filtersRef.current = filters
  /**
   * Turns a description into filters over the current ones (a property already filtered is
   * replaced) and clears the search; the new chips are the confirmation, and what it couldn't use
   * follows them as note chips. When nothing in it maps to a filter, the text stays in the search
   * as typed and the search explains under the field.
   */
  const askAi = (prompt: string) => {
    setAiBusy(true)
    setAiFailure(null)
    // Stands in for the model's round trip.
    window.setTimeout(() => {
      setAiBusy(false)
      const result = interpret(prompt)
      if (!changesSomething(result)) {
        setAiFailure({ prompt, ambiguous: result.ambiguous })
        return
      }
      setFilters({ query: '', conditions: applyInterpretation(filtersRef.current.conditions, result) })
      setAiNotes(interpretationNotes(result))
    }, 700)
  }
  const currentView: ViewState = { conditions: filters.conditions, columnVisibility, columnOrder, columnPinning, sorting }
  const views = useSavedViews({
    initial: initialSetup,
    current: currentView,
    apply: (s) => {
      setFilters({ query: '', conditions: s.conditions })
      setSorting(s.sorting)
      setColumnVisibility(s.columnVisibility)
      setColumnOrder(s.columnOrder)
      setColumnPinning(s.columnPinning)
    },
    notify,
    // Kept until the stash is put back, so the open view never goes missing on the way out.
    extraViews: EXTRA_VIEWS[stash.current?.id ?? scenario.id] ?? EXTRA_VIEWS[scenario.id],
    // The filters and columns of a "Filters" or "Many views" state never replace the user's own, not even after a reload.
    paused: scenario.id === 'views-many' || filterStateOf(scenario.id) !== undefined || (stash.current !== null && filterStateOf(stash.current.id) !== undefined),
  })
  /** Visible width of the table's scroll area; caps how much of it pinned columns may take. */
  const [tableWidth, setTableWidth] = useState(0)
  const pinLimit = tableWidth * PINNED_WIDTH_SHARE
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<DetailTab>('profile')
  /** The column of the cell that opened the details, for the focus when they close. */
  const detailOpener = useRef<'respondent' | 'consent'>('respondent')
  /** The detail is shown as a centered modal instead of the side panel. */
  const [detailExpanded, setDetailExpanded] = useState(false)
  const [detailWidth, setDetailWidth] = useStoredState('respondent-hub:drawer-2:detail-width', 440, isNumber)
  const [filterWidth, setFilterWidth] = useStoredState('respondent-hub:drawer-2:filter-width', FILTER_DEFAULT_W, isNumber)
  const [projectNavOpen, setProjectNavOpen] = useStoredState('respondent-hub:drawer-2:project-nav-open', true, isBoolean)
  /** Prototype-only: the states drawer, docked at the right edge (see prototype/PrototypeStates). */
  const [storedStatesOpen, setStatesOpen] = useStoredState('respondent-hub:drawer-2:prototype-states-open', false, isBoolean)
  const statesOpen = storedStatesOpen && !TEST_MODE
  const taken = sideTaken(projectNavOpen, statesOpen)
  const [menu, setMenu] = useState<MenuState>(null)
  /**
   * The filters drawer, in the detail panel's place (null when closed). `prop` is the section to
   * open and scroll to (a chip, a column's "Filter…"); a new `seq` asks again while it's open.
   */
  const [filterPanel, setFilterPanel] = useState<{ prop: string | null; seq: number } | null>(null)
  /** Prototype-only: which take on the filters is on view (see prototype/filterVersion). */
  const filterVersion = useFilterVersion()
  const viewsVersion = useViewsVersion()
  /** The popover version of the filters, in place of the drawer (null when closed). */
  const [filterPop, setFilterPop] = useState<FilterPopoverTarget | null>(null)
  /** The Views or Columns side panel, also in the detail panel's place (null when closed). */
  const [tool, setTool] = useState<Tool | null>(null)
  /** A row whose name should turn into a text field ("Rename" in the row menu). */
  const [renamingId, setRenamingId] = useState<string | null>(null)
  /** The new column popover is open, under the "+" after the last column header. */
  const [addingColumn, setAddingColumn] = useState(false)
  /** A custom column being edited (popover under its header) or waiting on the delete confirmation. */
  const [editingColumn, setEditingColumn] = useState<string | null>(null)
  const [deletingColumn, setDeletingColumn] = useState<string | null>(null)
  /** Respondents waiting on the remove confirmation. */
  const [removing, setRemoving] = useState<string[] | null>(null)
  /** The recordings open for a row: its self captures list, or its tech check video. */
  const [playing, setPlaying] = useState<{ id: string; kind: RecordingKind } | null>(null)
  const playingRespondent = playing ? data.find((r) => r.id === playing.id) : undefined

  const closeBtn = useRef<HTMLButtonElement>(null)
  // The docked panel's width is clamped to the window (clampPanelWidth): clamp again when it resizes.
  const [, setWindowWidth] = useState(() => window.innerWidth)
  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // The respondent detail, the filters, Views and Columns share the side panel: opening one closes the others.
  /** `tab`: the tab to show. Without one, an open panel keeps its tab and a closed one starts on the first. */
  const openDetail = (id: string, tab?: DetailTab) => {
    setFilterPanel(null)
    setTool(null)
    setDetailTab((cur) => tab ?? (selectedId ? cur : 'profile'))
    detailOpener.current = tab === 'consent' ? 'consent' : 'respondent'
    setSelectedId(id)
    setMenu(null)
  }
  const closeDetail = () => {
    const id = selectedId
    setSelectedId(null)
    setDetailExpanded(false)
    // Back to the cell that opened the panel, in the row of the respondent on view
    requestAnimationFrame(() => {
      const name = document.querySelector<HTMLElement>(`[data-opener="${id}"]`)?.closest<HTMLElement>('.td')
      const from = name?.parentElement?.querySelector<HTMLElement>(`.td[data-col="${detailOpener.current}"]`)
      ;(from ?? name)?.focus()
    })
  }
  /** `anchorKey`: what the popover version opens under. The drawer versions don't use it. */
  const openFilters = (prop: string | null, anchorKey = FILTERS_ANCHOR) => {
    if (filterVersion === 'popover') {
      setMenu(null)
      setFilterPop((cur) => ({ anchorKey, prop, seq: (cur?.seq ?? 0) + 1 }))
      return
    }
    setSelectedId(null)
    setDetailExpanded(false)
    setMenu(null)
    setTool(null)
    setFilterPanel((cur) => ({ prop, seq: (cur?.seq ?? 0) + 1 }))
  }
  const closeFilters = () => {
    setFilterPanel(null)
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-filters-toggle]')?.focus())
  }
  const closeFilterPop = () => {
    setFilterPop(null)
    // Filters left without a value go with the popover: nothing on screen would show them.
    setFilters((prev) => ({ ...prev, conditions: activeConditions(prev.conditions) }))
  }
  // Another version of the filters starts closed.
  useEffect(() => {
    setFilterPanel(null)
    setFilterPop(null)
  }, [filterVersion])
  const openTool = (next: Tool) => {
    setSelectedId(null)
    setDetailExpanded(false)
    setMenu(null)
    setFilterPanel(null)
    setTool(next)
  }
  const closeTool = () => {
    const was = tool
    setTool(null)
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-tool="${was}"]`)?.focus())
  }
  const closeSidePanel = () => (filterPanel ? closeFilters() : tool ? closeTool() : closeDetail())
  // Switching to a release without them closes the details drawer and unpicks the rows.
  useEffect(() => {
    if (!hasDetails) {
      setSelectedId(null)
      setDetailExpanded(false)
    }
    if (!hasBulkActions) setRowSelection({})
  }, [hasDetails, hasBulkActions])

  const noSegments = scenario.id === 'no-segments' || scenario.id === 'empty-no-segments'
  /** "View only": the user can see respondents but not change them, so nothing to edit is offered. */
  const readOnly = scenario.id === 'view-only' || scenario.id === 'studies-view-only'
  const allCustomColumns = useCustomColumns()
  // A project without segments has no screener yet either.
  const customColumns = useMemo(
    () => (noSegments ? allCustomColumns.filter((c) => !SCREENER_COLUMN_IDS.has(c.id)) : allCustomColumns),
    [noSegments, allCustomColumns],
  )
  const tableColumns = useMemo(
    () => withCustomColumns(noSegments ? STANDARD_COLUMNS : columns, customColumns),
    [noSegments, customColumns],
  )
  const shownSizing = useMemo(() => {
    const filtered = new Set(activeConditions(filters.conditions).flatMap((c) => getProperty(c.prop).column ?? []))
    return withFilteredWidths(columnSizing, tableColumns, filtered, columnPinning.start ?? [])
  }, [columnSizing, tableColumns, filters.conditions, columnPinning])
  /** Undoes the last bulk edit, until something else is edited in the table (see useBulkEdit). */
  const undoBulk = useRef<(() => void) | null>(null)
  const table = useTable({
    features,
    columns: tableColumns,
    data,
    getRowId: (r) => r.id,
    state: {
      globalFilter: tableFilters,
      // A sort by a segment column waits until the segment columns are back.
      sorting: noSegments ? sorting.filter((s) => !isSegmentColumn(s.id)) : sorting,
      columnVisibility,
      columnSizing: shownSizing,
      rowSelection,
      columnPinning,
      columnOrder,
    },
    onGlobalFilterChange: (updater) => setFilters((prev) => functionalUpdate(updater, prev)),
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnSizingChange: setColumnSizing,
    onRowSelectionChange: setRowSelection,
    onColumnPinningChange: (updater) => setColumnPinning((prev) => functionalUpdate(updater, prev)),
    onColumnOrderChange: (updater) => setColumnOrder((prev) => functionalUpdate(updater, prev)),
    defaultColumn: { minSize: 90, maxSize: 600 },
    columnResizeMode: 'onChange',
    globalFilterFn: respondentFilter,
    getColumnCanGlobalFilter: (column) => column.id === 'respondent',
    enableMultiSort: false,
    // Rows are picked only for bulk actions, so a release without them has no row checkboxes.
    enableRowSelection: hasBulkActions,
    enableSortingRemoval: false,
    meta: {
      readOnly,
      // View only in V1 leaves the row menu nothing to offer.
      hasRowMenu: !readOnly || hasDetails || hasExport,
      selectedId,
      menu,
      renamingId,
      onRenameStarted: () => setRenamingId(null),
      onOpen: hasDetails ? openDetail : undefined,
      onToggleMenu: (next) => {
        setMenu((cur) => (cur && cur.type === next.type && cur.id === next.id ? null : next))
      },
      columnFilter: (columnId) => {
        const condition = activeConditions(filters.conditions).find((c) => getProperty(c.prop).column === columnId)
        if (!condition) return undefined
        const anchor = filterMarkAnchor(columnId)
        const open = filterPop?.anchorKey === anchor
        return {
          text: chipText(condition).full,
          open: filterVersion === 'popover' ? open : undefined,
          onEdit: () => (open ? closeFilterPop() : openFilters(condition.prop, anchor)),
        }
      },
      onUpdate: (id, patch) => {
        undoBulk.current = null
        editRespondents([id], () => patch)
      },
      onPlay: (id, kind) => {
        setMenu(null)
        setPlaying({ id, kind })
      },
      emailTaken: (email, exceptId) => (emailOwners.get(email.trim().toLowerCase()) ?? []).some((id) => id !== exceptId),
      heldOrder,
      trailingIds: trailing,
      onAddRespondent: (draft) => {
        const [added] = createRespondents([draft], data)
        setData((d) => [...d, added])
        setTrailing((t) => [...t, added.id])
        if (!matchesFilters(added, filters)) {
          notify(`${added.name} was added. The current filters hide them.`, { label: 'Show all', onClick: () => setFilters(EMPTY_FILTERS) })
        }
        return added.id
      },
      onPasteRows: (text, columnIds) => pasteRows(text, columnIds),
    },
  })

  // A new sort puts the respondents added since the last one in their sorted place.
  useEffect(() => setTrailing([]), [sorting])

  // A prototype state puts back what the previous one replaced, then sets up its own data.
  useEffect(() => {
    const prev = stash.current
    const filterState = filterStateOf(scenario.id)
    const studiesState = studiesStateOf(scenario.id)
    const withStudies = (rows: Respondent[]) => rows.map((r) => (r.id === STUDIES_RESPONDENT ? { ...r, ...studiesState } : r))
    if (prev?.id === scenario.id) {
      // Picked again: a "Filters" or "Studies tab" state goes back to how it starts.
      if (filterState) views.restore(null, filterState)
      if (studiesState && prev.data) setData(withStudies(prev.data))
      return
    }
    if (prev?.data) {
      setData(prev.data)
      setTrailing([])
    }
    // The view first: applying one clears the search.
    if (prev?.view) views.restore(prev.view.id, prev.view.state)
    if (prev?.query !== undefined) setFilters((f) => ({ ...f, query: prev.query! }))
    stash.current = null
    if (scenario.id === 'default') return
    stash.current = { id: scenario.id }
    // Coming from another state, the user's own setup is the one it kept.
    const ownView = prev?.view ?? { id: views.activeView?.id ?? null, state: snapshot(currentView) }
    if (scenario.id === 'empty-project' || scenario.id === 'empty-no-segments') {
      // Coming from the other empty state, the rows to put back are the ones it kept.
      stash.current.data = prev?.data ?? data
      setData([])
      setTrailing([])
      setRowSelection({})
      setSelectedId(null)
      setDetailExpanded(false)
      setLastAdded(null)
    } else if (scenario.id === 'no-results') {
      stash.current.query = prev?.query ?? filters.query
      setFilters((f) => ({ ...f, query: NO_MATCH_QUERY }))
    } else if (scenario.id === 'empty-view') {
      stash.current.view = ownView
      views.restore(EMPTY_VIEW.id, EMPTY_VIEW.state)
    } else if (scenario.id === 'views-many') {
      // The table stays as it is; what was open comes back if one of these views is open when leaving
      stash.current.view = ownView
    } else if (filterState) {
      stash.current.view = ownView
      stash.current.query = prev?.query ?? filters.query
      views.restore(null, filterState)
    } else if (studiesState) {
      stash.current.data = prev?.data ?? data
      setData(withStudies(stash.current.data))
    }
  }, [scenario.id, scenario.seq])
  // A "Studies tab" state opens its respondent's details, also when it's picked again; leaving it closes them.
  const studiesShown = useRef(false)
  useEffect(() => {
    const show = hasDetails && !!studiesStateOf(scenario.id)
    if (show) {
      openDetail(STUDIES_RESPONDENT, 'studies')
      requestAnimationFrame(() => document.querySelector(`[data-opener="${STUDIES_RESPONDENT}"]`)?.scrollIntoView({ block: 'nearest' }))
    } else if (studiesShown.current) {
      setSelectedId(null)
      setDetailExpanded(false)
    }
    studiesShown.current = show
  }, [scenario.id, scenario.seq, hasDetails])
  // A "Filters" state starts with the filters closed, except the one that shows a list open. It
  // opens again in the other version, and when it's picked again.
  const longListShown = useRef(false)
  useEffect(() => {
    if (filterStateOf(scenario.id) || longListShown.current) {
      setFilterPanel(null)
      setFilterPop(null)
    }
    longListShown.current = scenario.id === 'filters-long-list'
    if (longListShown.current) openFilters(LONG_LIST_PROP)
  }, [scenario.id, scenario.seq, filterVersion])
  // "Loading, then loaded": the rows come in after a moment; picking it again replays it.
  const [loadedSeq, setLoadedSeq] = useState(-1)
  useEffect(() => {
    if (scenario.id !== 'loading-then') return
    const timer = window.setTimeout(() => setLoadedSeq(scenario.seq), LOADING_MS)
    return () => window.clearTimeout(timer)
  }, [scenario.id, scenario.seq])
  const loading = scenario.id === 'loading' || (scenario.id === 'loading-then' && loadedSeq !== scenario.seq)

  /**
   * Rows pasted in the entry row fill the columns from the pasted cell on, by position, skipping
   * the columns the product fills. Rows without issues are added at once; any issue (a duplicate
   * email, an empty name…) opens the dialog first, and nothing is added until the user picks there.
   */
  const pasteRows = (text: string, columnIds: string[]) => {
    setMenu(null)
    const targets = columnIds.flatMap((id) => {
      const field = fieldForColumn(id)
      return field ? [{ field, label: String(table.getColumn(id)?.columnDef.header ?? id) }] : []
    })
    if (!targets.length) return notify('Paste starting in the Respondent, Email, Phone or a segment column.')
    const result = readEntryPaste(text)
    if ('error' in result) return notify(result.error)
    const { rows } = result
    const width = rows[0].length
    const mapping: Mapping = Array.from({ length: width }, (_, i) => targets[i]?.field ?? null)
    const labels = Array.from({ length: width }, (_, i) => targets[i]?.label ?? '')
    if (rows.some((r) => r.slice(targets.length).some(Boolean))) notify('Some cells didn’t fit the table’s columns and were skipped.')
    const checked = checkRows(rows, mapping, data)
    if (checked.every((c) => c.draft)) addRespondents(createRespondents(checked.map((c) => c.draft!), data))
    else setPasteIssues({ rows, mapping, labels })
  }

  // Save widths once a drag ends (sizing updates on every pointer move while dragging).
  const isResizing = table.state.columnResizing.isResizingColumn !== false
  useEffect(() => {
    if (!isResizing) saveColumnSizing(columnSizing)
  }, [columnSizing, isResizing])

  // Pasting spreadsheet rows anywhere on the page (outside form fields) opens the preview.
  useEffect(() => {
    if (!FEATURES.pasteImport || pasteText !== null || readOnly) return
    const onPaste = (e: ClipboardEvent) => {
      if (isEditableTarget(e.target)) return
      const text = e.clipboardData?.getData('text/plain') ?? ''
      // Only multi-cell selections (tabs or line breaks); a single copied value pastes normally.
      if (!/[\t\n]/.test(text.trim())) return
      e.preventDefault()
      setMenu(null)
      setPasteText(text)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [pasteText, readOnly])

  const addRespondents = (added: Respondent[]) => {
    setData((d) => [...d, ...added])
    setTrailing((t) => [...t, ...added.map((r) => r.id)])
    setLastAdded({ ids: added.map((r) => r.id), hidden: added.filter((r) => !matchesFilters(r, filters)).length })
    setPasteText(null)
    setPasteIssues(null)
  }
  const undoAdd = () => {
    if (!lastAdded) return
    const ids = new Set(lastAdded.ids)
    setData((d) => d.filter((r) => !ids.has(r.id)))
    setRowSelection((sel) => Object.fromEntries(Object.entries(sel).filter(([id]) => !ids.has(id))))
    if (selectedId && ids.has(selectedId)) setSelectedId(null)
    setLastAdded(null)
    // Back to the entry row, where the rows were added from: its last used cell, or the name.
    requestAnimationFrame(() => {
      const used = document.querySelector<HTMLElement>('.entry-row .td[tabindex="0"]')
      if (used) focusCell(used)
      else focusRespondent()
    })
  }
  /** Closes the "respondents added" notice; the focus goes back to the last cell used. */
  const dismissAdded = () => {
    setLastAdded(null)
    requestAnimationFrame(() => focusCell(gridTabStop()))
  }
  /**
   * Focuses a respondent's name cell once the table has rendered. Without one, the entry row's; when
   * the filters leave no row at all, the empty state's button.
   */
  const focusRespondent = (id?: string) =>
    requestAnimationFrame(() => {
      const cell = (row: string) => document.querySelector<HTMLElement>(`.td[data-row="${CSS.escape(row)}"][data-col="respondent"]`)
      const target = (id && cell(id)) || cell(ENTRY_ROW_ID) || document.querySelector<HTMLElement>('.empty-state button')
      focusCell(target)
    })
  /** Opens the remove confirmation; the bulk actions, row menu and detail panel all use it. */
  const askRemove = (ids: string[]) => {
    setMenu(null)
    setRemoving(ids)
  }
  const removeRespondents = (ids: ReadonlySet<string>) => {
    setData((d) => d.filter((r) => !ids.has(r.id)))
    setRowSelection((sel) => Object.fromEntries(Object.entries(sel).filter(([id]) => !ids.has(id))))
    if (selectedId && ids.has(selectedId)) {
      setSelectedId(null)
      setDetailExpanded(false)
    }
    setLastAdded(null)
  }

  const selected = data.find((r) => r.id === selectedId) ?? null
  const filtersOpen = filterPanel !== null
  /** Filters, Views or Columns fills the side panel (they share the filters drawer's width). */
  const toolOpen = filtersOpen || tool !== null
  /** Expanded: the detail opens as a centered modal at any width. */
  const modalOpen = selected !== null && detailExpanded
  /** The side panel is always docked beside the table, at any width: it never covers the page. */
  const docked = toolOpen || (selected !== null && !detailExpanded)
  const panelWidth = toolOpen ? clampFilterWidth(filterWidth, taken) : clampDetailWidth(detailWidth, taken)

  // Previous / next follow the table's current order (sorting and filters).
  const order = withTrailing(inHeldOrder(table.getRowModel().rows, heldOrder), trailing).map((row) => row.id)
  const at = selectedId ? order.indexOf(selectedId) : -1
  const prevId = at > 0 ? order[at - 1] : null
  const nextId = at >= 0 && at < order.length - 1 ? order[at + 1] : null
  /** The row left closest to the ones removed: the one after the last of them, else the one before. */
  const neighbourOf = (ids: string[]) => {
    const last = Math.max(...ids.map((id) => order.indexOf(id)))
    return order[last + 1] ?? order.slice(0, last).reverse().find((id) => !ids.includes(id))
  }

  // Expanded detail (modal): lock page scroll, move focus in, close on Escape.
  useEffect(() => {
    document.body.classList.toggle('scroll-lock', modalOpen)
    if (!modalOpen) return
    if (!document.activeElement?.closest('.detail')) closeBtn.current?.focus()
    const onKey = (e: KeyboardEvent) =>
      e.key === 'Escape' && !document.querySelector('dialog[open], .menu') && closeSidePanel()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [modalOpen, filtersOpen, tool])

  const pickedIds = data.filter((r) => rowSelection[r.id]).map((r) => r.id)
  const pickedCount = pickedIds.length
  // Prototype-only: a way to set a column's value on several respondents (see prototype/bulkEditVersion).
  const pickedBulkEdit = useBulkEditVersion()
  const bulkEditVersion = hasBulkActions && !readOnly ? pickedBulkEdit : 'off'
  const bulkFields = useMemo(() => bulkFieldsFor(customColumns, !noSegments), [customColumns, noSegments])
  const shownIds = new Set(order)
  const hiddenPicked = pickedIds.filter((id) => !shownIds.has(id)).length
  const bulkEdit = useBulkEdit({
    version: bulkEditVersion,
    table,
    data,
    fields: bulkFields,
    pickedIds,
    hiddenPicked,
    edit: editRespondents,
    restore: (change) => setData((d) => d.map(change)),
    undoRef: undoBulk,
    notify,
  })
  const total = TOTAL_RESPONDENTS + data.length - respondents.length
  const metric = activeMetric('all', filters)
  /** Respondents the filters and search leave, scaled from the loaded sample to the whole project. */
  const shownCount = projectCount(table.getFilteredRowModel().rows.length, data.length, total)
  /** The empty state's button: clears the search, the filters and what the AI search said about them. */
  const clearFilters = () => {
    setFilters(EMPTY_FILTERS)
    setAiNotes([])
    setAiFailure(null)
    // The button goes away with the message, so focus moves to the Filters button, as with the chips' "Clear".
    document.querySelector<HTMLElement>('[data-filters-toggle]')?.focus()
  }
  /** Leaves the open view, without its filters, and keeps the search. */
  const searchAllRespondents = () => {
    const { query } = filters
    views.open(null)
    setFilters((prev) => ({ ...prev, query }))
    setAiNotes([])
    document.querySelector<HTMLElement>('.search-ai input')?.focus()
  }
  // No row left: the search, the filters or a saved view leave no one (one message for all of them).
  // An empty project shows no message: just the blank table with its entry row, to type in the first respondents.
  // Twenty version of the views: a search inside a view says so, and can go on in the whole project.
  const searchedView =
    inRelease('savedViews', release) && viewsVersion === 'twenty' && views.activeView && searchTerms(filters.query).length > 0
      ? { name: views.activeView.name, onSearchAll: searchAllRespondents }
      : undefined
  const emptyState = data.length === 0 ? null : <NoResultsOverlay onClear={clearFilters} searchedView={searchedView} />

  /** Opens the new column popover, under the "+" after the last column header. */
  const openAddColumn = () => {
    setMenu(null)
    setEditingColumn(null)
    setAddingColumn(true)
  }
  const createColumn = (name: string, pii: boolean) => {
    const column = addCustomColumn(name, pii)
    setAddingColumn(false)
    notify(`Column “${column.label}” added`)
    // The new column is last: scroll the table to its right end and put focus on the new header.
    revealNewColumn(column.id)
  }
  /** Waits for the new column's header to render, then scrolls the table all the way right and focuses it. */
  const revealNewColumn = (id: string) => {
    let frames = 0
    const step = () => {
      const th = document.querySelector<HTMLElement>(`.thead .th[data-col="${CSS.escape(id)}"]`)
      if (!th) {
        if (++frames < 10) requestAnimationFrame(step)
        return
      }
      const scroller = th.closest<HTMLElement>('.table-scroll')
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      scroller?.scrollTo({ left: scroller.scrollWidth, behavior: smooth ? 'smooth' : 'auto' })
      th.focus({ preventScroll: true })
    }
    requestAnimationFrame(step)
  }

  const focusColumnHeader = (id: string) =>
    requestAnimationFrame(() => focusCell(document.querySelector<HTMLElement>(`.thead .th[data-col="${CSS.escape(id)}"]`)))
  const editingCustom = customColumns.find((c) => c.id === editingColumn)
  const deletingCustom = customColumns.find((c) => c.id === deletingColumn)
  /** Deletes a custom column with its values, and takes it out of the filters, the sort and the column setup. */
  const deleteColumn = (id: string) => {
    const label = customColumns.find((c) => c.id === id)?.label ?? ''
    const without = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([key]) => key !== id))
    removeCustomColumn(id)
    setData((d) => d.map((r) => (r.custom && id in r.custom ? { ...r, custom: without(r.custom) } : r)))
    setFilters((f) => ({ ...f, conditions: f.conditions.filter((c) => c.prop !== id) }))
    setSorting((s) => s.filter((x) => x.id !== id))
    setColumnOrder((o) => o.filter((x) => x !== id))
    setColumnPinning((p) => ({ ...p, start: p.start.filter((x) => x !== id) }))
    setColumnVisibility((v) => without(v))
    setColumnSizing((s) => without(s))
    setDeletingColumn(null)
    notify(`Column “${label}” deleted`)
    requestAnimationFrame(() => anchorFor(ADD_COLUMN_ANCHOR)?.focus())
  }

  let menuNode = null
  if (menu?.type === 'col') {
    const column = table.getColumn(menu.id)
    if (column) {
      const header = String(column.columnDef.header)
      // The MUI X Data Grid column menu, with filtering first (a click on the header already sorts): filtering, sorting,
      // position (pinning and moving), then columns, each group divided.
      // Items that don't apply to the column are left out rather than disabled.
      const groups: MenuItem[][] = []
      // Opens the filters on this column: its section in the drawer, or the popover under its header.
      const filterProp = propertyForColumn(column.id)
      if (filterProp) {
        groups.push([{ label: 'Filter…', icon: 'funnelSimple', onSelect: () => openFilters(filterProp.id, `col:${column.id}`) }])
      }
      if (column.getCanSort()) {
        const sorted = column.getIsSorted()
        groups.push([
          ...(sorted !== 'asc' ? [{ label: 'Sort by ASC', icon: 'arrowUp', onSelect: () => column.toggleSorting(false) } as const] : []),
          ...(sorted !== 'desc' ? [{ label: 'Sort by DESC', icon: 'arrowDown', onSelect: () => column.toggleSorting(true) } as const] : []),
          ...(sorted ? [{ label: 'Unsort', onSelect: () => column.clearSorting() }] : []),
        ])
      }
      const position: MenuItem[] = []
      // Respondent can't be pinned or unpinned (it is always pinned).
      if (column.getCanPin() && column.getIsPinned()) {
        position.push({ label: 'Unpin', onSelect: () => column.pin(false) })
      } else if (column.getCanPin()) {
        // Pinned columns, this one included, must fit in the limit; otherwise say how to make room.
        const pinnedWidth = table.getStartVisibleLeafColumns().reduce((w, c) => w + c.getSize(), 0)
        position.push(
          pinnedWidth + column.getSize() <= pinLimit
            ? { label: 'Pin to left', icon: 'pin', onSelect: () => column.pin('start') }
            : { label: 'Pin to left', icon: 'pin', disabled: true, description: 'Unpin a column to pin this one' },
        )
      }
      // Moves past the next shown column; pinned columns move only among the pinned ones.
      const left = shownNeighbour(table, column, -1)
      const right = shownNeighbour(table, column, 1)
      if (left) position.push({ label: 'Move left', icon: 'arrowLeft', onSelect: () => moveColumn(table, column.id, left.id, 'before') })
      if (right) position.push({ label: 'Move right', icon: 'arrowRight', onSelect: () => moveColumn(table, column.id, right.id, 'after') })
      if (position.length) groups.push(position)
      groups.push([
        ...(column.getCanHide()
          ? [
              {
                label: 'Hide column',
                icon: 'eyeSlash',
                onSelect: () => {
                  // Its header goes away with the focus on it: move to the next header, else the previous one.
                  const shown = table.getHeaderGroups()[0].headers.map((h) => h.column.id)
                  const at = shown.indexOf(column.id)
                  column.toggleVisibility(false)
                  focusColumnHeader(shown[at + 1] ?? shown[at - 1])
                },
              } as const,
            ]
          : []),
        // Opens the Columns side panel (the Columns button in the list header does the same).
        {
          label: 'Manage columns',
          icon: 'columns',
          onSelect: () => openTool('columns'),
        },
        // Widths are remembered per user without a Save; only offered once a column was resized.
        ...(isDefaultColumnSizing(columnSizing)
          ? []
          : [
              {
                label: 'Reset column widths',
                icon: 'arrowCounterClockwise',
                onSelect: () => {
                  setColumnSizing(DEFAULT_COLUMN_SIZING)
                  notify('Column widths reset')
                },
              } as const,
            ]),
      ])
      // Columns people added: edited (name and PII) or deleted here (not in View only).
      const custom = customColumns.find((c) => c.id === column.id)
      if (custom && !readOnly) {
        groups.push([
          {
            label: 'Edit column',
            icon: 'pencil',
            onSelect: () => {
              setAddingColumn(false)
              setEditingColumn(custom.id)
            },
          },
          { label: 'Delete column', icon: 'trash', danger: true, onSelect: () => setDeletingColumn(custom.id) },
        ])
      }
      const items = groups.flatMap((group, g) => group.map((item, i) => ({ ...item, separatorBefore: g > 0 && i === 0 })))
      menuNode = (
        <FloatingMenu
          anchorKey={`col:${column.id}`}
          label={`Column options: ${header}`}
          align="end"
          items={items}
          onClose={() => setMenu(null)}
        />
      )
    }
  } else if (menu?.type === 'row') {
    const r = data.find((x) => x.id === menu.id)
    if (r) {
      menuNode = (
        <FloatingMenu
          anchorKey={`row:${r.id}`}
          label={`Actions for ${r.name}`}
          align="start"
          width={224}
          onClose={() => setMenu(null)}
          // View only: just what doesn't change the respondent.
          items={
            readOnly
              ? [
                  ...(hasDetails ? [{ label: 'Open details', onSelect: () => openDetail(r.id) }] : []),
                  ...(hasExport ? [{ label: 'Export to CSV', icon: 'download' as const, separatorBefore: hasDetails }] : []),
                ]
              : [
                  ...(hasDetails ? [{ label: 'Open details', onSelect: () => openDetail(r.id) }] : []),
                  { label: 'Rename', icon: 'pencil', onSelect: () => setRenamingId(r.id) },
                  ...withInterviewSessions(ASSIGN_ITEMS, (session) => pickInterview([r.id], session), r.interviews ?? []).map((item, i) => ({
                    ...item,
                    separatorBefore: i === 0,
                    heading: i === 0 ? 'Assign' : undefined,
                  })),
                  ...(hasExport ? [{ label: 'Export to CSV', icon: 'download' as const, separatorBefore: true }] : []),
                  { label: 'Remove from project', icon: 'trash', danger: true, separatorBefore: true, onSelect: () => askRemove([r.id]) },
                ]
          }
        />
      )
    }
  }

  return (
    <div
      className={[modalOpen && 'is-detail-modal', docked && 'is-docked', projectNavOpen && 'is-project-nav-open', statesOpen && 'is-proto-open',
        !FEATURES.metricStrip ? 'no-metrics' : tableScrolled && 'metrics-condensed']
        .filter(Boolean)
        .join(' ')}
      style={{ '--detail-w': `${panelWidth}px`, '--proto-w': `${PROTOTYPE_DRAWER_W}px` } as CSSProperties}
    >
      <OrgRail />
      <AppHeader navOpen={projectNavOpen} onToggleNav={() => setProjectNavOpen(!projectNavOpen)} page="Respondents" />
      <ProjectSidebar
        hidden={!projectNavOpen}
        current={{ section: 'Fielding', item: 'Respondents' }}
        onNavigate={navigateFromSidebar}
        prototypeStates={TEST_MODE ? undefined : { open: statesOpen, onToggle: () => setStatesOpen(!statesOpen) }}
      />
      <main className="page" id="respondents">
        <header className="page-head">
          <div className="page-title">
            <h1 id="list-h">Respondents</h1>
            {readOnly && <ViewOnlyBadge />}
          </div>
          {/* Design system buttons and menu. The options are placeholders: they only close the menu for now. */}
          <div className="page-actions">
            <DropdownMenu
              onOpenChange={(open) => {
                // One menu at a time: opening this one closes a row menu.
                if (open) setMenu(null)
              }}
            >
              {/* The DS tooltip needs its provider; the app header has its own. */}
              <TooltipProvider>
                <WithTooltip label="More actions">
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" aria-label="More actions">
                      <Icon name="dotsVerticalBold" />
                    </Button>
                  </DropdownMenuTrigger>
                </WithTooltip>
              </TooltipProvider>
              <DropdownMenuContent align="end" aria-label="More actions">
                {/* Leads to another page (none yet), hence the trailing arrow and the divider below it.
                    The DS item has no trailing slot: the arrow sits at its right edge (app.css). */}
                <DropdownMenuItem className="ds-menu-item-trail" icon={<Icon name="chartDonut" />} description="Go to the Segments page">
                  Manage Segments
                  <span className="ds-menu-trail">
                    <Icon name="arrowRight" />
                  </span>
                </DropdownMenuItem>
                {/* View only: only the way to the Segments page stays */}
                {!readOnly && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem icon={<Icon name="arrowsLeftRight" />} description="Create segments from existing custom columns">
                      Recreate custom columns as segments
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            {!readOnly && (
              <Button>
                <Icon name="upload" />
                Upload Respondents
              </Button>
            )}
          </div>
        </header>
        {FEATURES.metricStrip && <MetricStrip
          data={data}
          total={total}
          active={metric}
          condensed={tableScrolled}
          onSelect={(id) => {
            // Like a status tab: only this metric's filter; picking the active metric again goes
            // back to everyone. The other parts of the open view stay as they are.
            setFilters({ query: '', conditions: metricConditions(metric === id ? 'all' : id) })
          }}
        />}
        <div className="layout">
          <section className="card list-card" aria-labelledby="list-h">
            <ListHeader
              // The releases and the versions of the views lay the toolbar out differently, and it is measured when it mounts
              key={`${release}-${viewsVersion}`}
              table={table}
              total={total}
              filters={filters}
              onFiltersChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
              views={views}
              canManageViews={!readOnly}
              tool={tool}
              onToggleTool={(next) => (tool === next ? closeTool() : openTool(next))}
              filtersOpen={filtersOpen || filterPop?.anchorKey === FILTERS_ANCHOR}
              popoverAnchor={filterVersion === 'popover' ? (filterPop?.anchorKey ?? null) : undefined}
              onToggleFilters={() => {
                if (filtersOpen) closeFilters()
                else if (filterPop?.anchorKey === FILTERS_ANCHOR) closeFilterPop()
                else openFilters(null)
              }}
              onAddFilter={() => {
                if (filterVersion !== 'popover') {
                  if (!filtersOpen) openFilters(null)
                } else if (filterPop?.anchorKey === ADD_FILTER_ANCHOR) closeFilterPop()
                else openFilters(null, ADD_FILTER_ANCHOR)
              }}
              onEditFilter={(prop, open) => (!open && filterPop?.anchorKey === filterChipAnchor(prop) ? closeFilterPop() : openFilters(prop, filterChipAnchor(prop)))}
              onAskAi={askAi}
              aiBusy={aiBusy}
              aiFailure={aiFailure}
              onDismissAiFailure={() => setAiFailure(null)}
              aiNotes={aiNotes}
              onAiNotesChange={setAiNotes}
              pickedCount={pickedCount}
              hiddenPicked={hiddenPicked}
              onPasteClick={FEATURES.pasteImport && !readOnly ? () => setPasteText('') : undefined}
              notice={
                lastAdded && (
                  <div className="notice" role="status">
                    <Icon name="check" />
                    <span>
                      <strong>{lastAdded.ids.length} respondent{lastAdded.ids.length === 1 ? '' : 's'} added</strong>
                      {lastAdded.hidden > 0 && ` · ${lastAdded.hidden} hidden by the current filters`}
                    </span>
                    {lastAdded.hidden > 0 && (
                      <button type="button" className="btn-link" onClick={() => setFilters(EMPTY_FILTERS)}>
                        Show all respondents
                      </button>
                    )}
                    <button type="button" className="btn-link" onClick={undoAdd}>Undo</button>
                    <button type="button" className="icon-btn" aria-label="Dismiss" onClick={dismissAdded}>
                      <Icon name="x" />
                    </button>
                  </div>
                )
              }
            />
            <RespondentsTable
              table={table}
              pinLimit={pinLimit}
              onWidthChange={setTableWidth}
              onScrolledChange={setTableScrolled}
              loading={loading}
              // The prototype knows the project's size before loading; the product would need it from the backend.
              loadingCount={data.length}
              emptyState={emptyState}
              bulkCell={bulkEdit.bulkCell}
              cellRange={bulkEdit.cellRange}
              addColumn={readOnly ? undefined : { open: addingColumn, onOpen: () => (addingColumn ? setAddingColumn(false) : openAddColumn()) }}
            />
            {/* Status bar under the grid (as in AG Grid / MUI X): rows shown. The picked count is on the
                floating bulk actions bar. Screen readers hear both through the status region in the list header. */}
            <div className="table-status" aria-hidden="true">
              {loading ? (
                <span>Loading respondents…</span>
              ) : (
                <span>
                  Respondents: <strong>{fmtCount(shownCount)}</strong>
                  {shownCount !== total && <> of {fmtCount(total)}</>}
                </span>
              )}
            </div>
            {/* Floats at the bottom, centred on this card, while rows are picked; it slides in and
                out by itself, so it stays rendered with no rows picked */}
            {hasBulkActions && (
              <BulkActions
                readOnly={readOnly}
                count={pickedCount}
                hidden={hiddenPicked}
                assignItems={withInterviewSessions(ASSIGN_ITEMS, (session) => pickInterview(data.filter((r) => rowSelection[r.id]).map((r) => r.id), session))}
                editForm={
                  bulkEditVersion === 'rows'
                    ? (onClose) => (
                        <BulkEditPopover
                          fields={bulkFields}
                          count={pickedCount}
                          onUpdate={(field, mode, values) => bulkEdit.updateField(field, pickedIds, mode, values)}
                          onClose={onClose}
                        />
                      )
                    : undefined
                }
                onClear={() => table.resetRowSelection(true)}
                onRemove={() => askRemove(data.filter((r) => rowSelection[r.id]).map((r) => r.id))}
              />
            )}
          </section>

          {filterPanel && (
            <FilterPanel
              filters={filters}
              data={data}
              toProject={(n) => projectCount(n, data.length, total)}
              resizable={docked}
              width={panelWidth}
              onWidthChange={(w) => setFilterWidth(clampFilterWidth(w, taken))}
              focus={filterPanel}
              closeRef={closeBtn}
              onConditionsChange={(conditions) => setFilters((prev) => ({ ...prev, conditions }))}
              onClose={closeFilters}
            />
          )}
          {tool && (
            <SidePanel
              id="columns-panel"
              title="Columns"
              icon="columns"
              resizable={docked}
              width={panelWidth}
              onWidthChange={(w) => setFilterWidth(clampFilterWidth(w, taken))}
              closeRef={closeBtn}
              onClose={closeTool}
            >
              <ColumnsPanel table={table} onNotify={notify} />
            </SidePanel>
          )}
          {selected && hasDetails && !filterPanel && !tool && (
            <DetailPanel
              r={selected}
              tab={detailTab}
              onTabChange={setDetailTab}
              hasSegments={!noSegments}
              customColumns={customColumns}
              readOnly={readOnly}
              asDialog={modalOpen}
              resizable={docked}
              width={panelWidth}
              closeRef={closeBtn}
              prevId={prevId}
              nextId={nextId}
              onNavigate={(id) => {
                setSelectedId(id)
                requestAnimationFrame(() => document.querySelector(`[data-opener="${id}"]`)?.scrollIntoView({ block: 'nearest' }))
              }}
              onWidthChange={(w) => setDetailWidth(clampDetailWidth(w, taken))}
              expanded={detailExpanded}
              onToggleExpand={() => setDetailExpanded(!detailExpanded)}
              onClose={closeDetail}
              onRemove={() => askRemove([selected.id])}
              onUpdate={(patch) => editRespondents([selected.id], () => patch)}
              emailTaken={(email) => (emailOwners.get(email.trim().toLowerCase()) ?? []).some((id) => id !== selected.id)}
              onOpenTechCheck={() => setPlaying({ id: selected.id, kind: 'tech' })}
              canOpenResults={scenario.id !== 'studies-no-access'}
              onRemind={(activity) => notify(`Reminder sent to ${selected.name} for ${activity.name}`)}
            />
          )}
        </div>
      </main>
      {statesOpen && (
        <PrototypeStatesDrawer
          onClose={() => {
            setStatesOpen(false)
            requestAnimationFrame(() => document.querySelector<HTMLElement>('.proto-toggle')?.focus())
          }}
        />
      )}
      <div className="scrim" onClick={closeSidePanel} />
      <div className="scrim-sheet" />
      {menuNode}
      {filterPop && (
        <FilterPopover
          key={filterPop.seq}
          target={filterPop}
          filters={filters}
          data={data}
          toProject={(n) => projectCount(n, data.length, total)}
          onConditionsChange={(conditions) => setFilters((prev) => ({ ...prev, conditions }))}
          onClose={closeFilterPop}
        />
      )}
      {addingColumn && !readOnly && (
        <NewColumnPopover
          takenNames={table.getAllLeafColumns().map((c) => String(c.columnDef.header))}
          onSave={createColumn}
          onClose={() => setAddingColumn(false)}
        />
      )}
      {editingCustom && !readOnly && (
        <NewColumnPopover
          key={editingCustom.id}
          editing={{ id: editingCustom.id, name: editingCustom.label, pii: editingCustom.pii }}
          takenNames={table.getAllLeafColumns().filter((c) => c.id !== editingCustom.id).map((c) => String(c.columnDef.header))}
          onSave={(name, pii) => {
            editCustomColumn(editingCustom.id, name, pii)
            setEditingColumn(null)
            focusColumnHeader(editingCustom.id)
          }}
          onClose={() => setEditingColumn(null)}
        />
      )}
      {deletingCustom && (
        <ConfirmDialog
          title="Delete column?"
          confirmLabel="Delete column"
          onCancel={() => {
            setDeletingColumn(null)
            focusColumnHeader(deletingCustom.id)
          }}
          onConfirm={() => deleteColumn(deletingCustom.id)}
        >
          “{deletingCustom.label}” and all its values will be removed from the table. This can’t be undone.
        </ConfirmDialog>
      )}
      {removing && (
        <RemoveConfirm
          names={removing.map((id) => data.find((r) => r.id === id)?.name ?? id)}
          hidden={removing.filter((id) => !shownIds.has(id)).length}
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            // The removed rows (and their buttons) are gone once the modal closes.
            const neighbour = neighbourOf(removing)
            removeRespondents(new Set(removing))
            setRemoving(null)
            focusRespondent(neighbour)
          }}
        />
      )}
      {playingRespondent && playing?.kind === 'tech' && <TechCheckDialog respondent={playingRespondent} onClose={() => setPlaying(null)} />}
      {playingRespondent && playing?.kind === 'self' && (
        <SelfCaptureHistoryDialog respondent={playingRespondent} onClose={() => setPlaying(null)} />
      )}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
      {pasteText !== null && (
        <PasteImportDialog initialText={pasteText} existing={data} onClose={() => setPasteText(null)} onAdd={addRespondents} />
      )}
      {pasteIssues && (
        <PasteIssuesDialog {...pasteIssues} existing={data} onClose={() => setPasteIssues(null)} onAdd={addRespondents} />
      )}
    </div>
  )
}
