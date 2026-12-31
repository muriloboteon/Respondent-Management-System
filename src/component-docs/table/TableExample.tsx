import {
  functionalUpdate,
  useTable,
  type ColumnOrderState,
  type ColumnPinningState,
  type ColumnSizingState,
  type ColumnVisibilityState,
  type SortingState,
} from '@tanstack/react-table'
import { useState } from 'react'
import { respondents, type Respondent } from '@data/respondents'
import { NoResultsOverlay } from '../../components/EmptyStates'
import { FloatingMenu, type MenuItem } from '../../components/FloatingMenu'
import { RespondentsTable } from '../../components/RespondentsTable'
import { focusCell } from '../../components/gridCells'
import { ASSIGN_ITEMS, withInterviewSessions } from '../../components/respondentActions'
import { checkRows, createRespondents, fieldForColumn, readEntryPaste, type Draft } from '../../import/spreadsheetPaste'
import { inHeldOrder, useHeldOrder } from '../../table/heldOrder'
import { moveColumn, shownNeighbour } from '../../table/columnOrder'
import { withFilteredWidths } from '../../table/filteredWidths'
import { PINNED_WIDTH_SHARE, columns, features, type MenuState } from '../../table/respondentsTable'
import './TableExample.css'

const NO_ROWS: Respondent[] = []
const NONE: string[] = []
const NO_WIDTHS: ColumnSizingState = {}
/** The row number column, before the pinned ones (NUMBER_COLUMN_W in RespondentsTable). */
const ROW_NUMBER_W = 48

/**
 * The prototype's own table with a few columns and rows. Its data and settings live only in the
 * example: nothing here changes the Respondents page. `state` shows it loading, without results or view only.
 */
export function TableExample({ show, rows, from = 0, sorted, filter, pinned = NONE, widths = NO_WIDTHS, state }: {
  /** Ids of the columns to show, besides Respondent. */
  show: string[]
  /** How many respondents. */
  rows: number
  /** Skips the first respondents, to start on ones with the example's columns filled in. */
  from?: number
  /** The column the table starts sorted by. */
  sorted?: { id: string; desc: boolean }
  /** A filter already applied: its column, how it reads out, and the respondents it keeps. */
  filter?: { column: string; text: string; keeps: (r: Respondent) => boolean }
  /** Ids of the columns pinned after Respondent. */
  pinned?: string[]
  /** Starting widths, for columns narrower or wider than their own. */
  widths?: ColumnSizingState
  state?: 'loading' | 'no-results' | 'view-only'
}) {
  const [data, setData] = useState<Respondent[]>(() => (filter ? respondents.filter(filter.keeps) : respondents).slice(from, from + rows))
  const readOnly = state === 'view-only'
  const [trailing, setTrailing] = useState<string[]>([])
  const [sorting, setSorting] = useState<SortingState>(sorted ? [sorted] : [])
  const [heldOrder, holdOrder] = useHeldOrder(JSON.stringify(sorting))
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>({})
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>(widths)
  const [columnPinning, setColumnPinning] = useState<ColumnPinningState>({ start: ['respondent', ...pinned], end: [] })
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>([])
  const [menu, setMenu] = useState<MenuState>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [width, setWidth] = useState(0)
  const [shownColumns] = useState(() => columns.filter((c) => c.id === 'respondent' || show.includes(c.id!)))
  const shownSizing = withFilteredWidths(columnSizing, shownColumns, new Set(filter ? [filter.column] : []), columnPinning.start ?? [])

  const table = useTable({
    features,
    columns: shownColumns,
    data: state === 'no-results' ? NO_ROWS : data,
    getRowId: (r) => r.id,
    state: { sorting, columnVisibility, columnSizing: shownSizing, columnPinning, columnOrder },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnSizingChange: setColumnSizing,
    onColumnPinningChange: (updater) => setColumnPinning((prev) => functionalUpdate(updater, prev)),
    onColumnOrderChange: (updater) => setColumnOrder((prev) => functionalUpdate(updater, prev)),
    defaultColumn: { minSize: 90, maxSize: 600 },
    columnResizeMode: 'onChange',
    enableMultiSort: false,
    enableRowSelection: false,
    enableSortingRemoval: false,
    meta: {
      readOnly,
      hasRowMenu: !readOnly,
      selectedId: null,
      menu,
      renamingId,
      onRenameStarted: () => setRenamingId(null),
      onToggleMenu: (next) => setMenu((cur) => (cur && cur.type === next.type && cur.id === next.id ? null : next)),
      // The mark shows the filter; the filters themselves aren't part of the example.
      columnFilter: (columnId) => (filter?.column === columnId ? { text: filter.text, onEdit: () => {} } : undefined),
      onUpdate: edit,
      onPlay: () => {},
      emailTaken: (email, exceptId) => data.some((r) => r.id !== exceptId && r.email?.toLowerCase() === email.trim().toLowerCase()),
      heldOrder,
      trailingIds: trailing,
      onAddRespondent: (draft) => add([draft])[0].id,
      // Rows that are all valid are added. The window that lists what to fix isn't part of the example.
      onPasteRows: (text, columnIds) => {
        const result = readEntryPaste(text)
        if ('error' in result) return
        const fields = columnIds.flatMap((id) => fieldForColumn(id) ?? [])
        const checked = checkRows(result.rows, result.rows[0].map((_, i) => fields[i] ?? null), data)
        if (fields.length && checked.every((c) => c.draft)) add(checked.map((c) => c.draft!))
      },
    },
  })

  /** An example that starts with pinned columns keeps them in place, even in a frame a little narrower than they need. */
  const [startPinned] = useState(() => (pinned.length ? ROW_NUMBER_W + table.getStartVisibleLeafColumns().reduce((w, c) => w + c.getSize(), 0) : 0))
  const pinLimit = Math.max(width * PINNED_WIDTH_SHARE, startPinned)

  return (
    <div className="table-example">
      <h1 id="list-h" className="sr-only">Respondents</h1>
      <RespondentsTable
        table={table}
        pinLimit={pinLimit}
        onWidthChange={setWidth}
        loading={state === 'loading'}
        loadingCount={rows}
        emptyState={state === 'no-results' ? <NoResultsOverlay onClear={() => {}} /> : undefined}
      />
      {menu?.type === 'row' && (
        <FloatingMenu
          anchorKey={`row:${menu.id}`}
          label="Row actions"
          align="start"
          width={224}
          items={rowItems(menu.id)}
          onClose={() => setMenu(null)}
        />
      )}
      {menu?.type === 'col' && (
        <FloatingMenu
          anchorKey={`col:${menu.id}`}
          label={`Column options: ${String(table.getColumn(menu.id)?.columnDef.header)}`}
          align="end"
          items={columnItems(menu.id)}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  )

  function edit(id: string, patch: Partial<Respondent>) {
    holdOrder(inHeldOrder(table.getRowModel().rows, heldOrder).map((row) => row.id))
    setData((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  function add(drafts: Draft[]) {
    // Ids only need to be unique in the example.
    const added = createRespondents(drafts, respondents).map((r, i) => ({ ...r, id: `${r.id}-${data.length + i}` }))
    setData((d) => [...d, ...added])
    setTrailing((t) => [...t, ...added.map((r) => r.id)])
    return added
  }

  /** The row menu, as in the product. Removing doesn't ask to confirm here. */
  function rowItems(id: string): MenuItem[] {
    const assigned = data.find((r) => r.id === id)?.interviews ?? []
    const assign = withInterviewSessions(
      ASSIGN_ITEMS,
      (session) => edit(id, { interviews: assigned.includes(session.id) ? [] : [session.id] }),
      assigned,
    )
    return [
      { label: 'Rename', icon: 'pencil', onSelect: () => setRenamingId(id) },
      ...assign.map((item, i) => ({ ...item, separatorBefore: i === 0, heading: i === 0 ? 'Assign' : undefined })),
      {
        label: 'Remove from project',
        icon: 'trash',
        danger: true,
        separatorBefore: true,
        onSelect: () => setData((prev) => prev.filter((r) => r.id !== id)),
      },
    ]
  }

  /** The column menu, as in the product. "Filter…" and "Manage columns" open other parts of the page, so here they only close the menu. */
  function columnItems(id: string): MenuItem[] {
    const column = table.getColumn(id)!
    const sorted = column.getIsSorted()
    const left = shownNeighbour(table, column, -1)
    const right = shownNeighbour(table, column, 1)
    const pinnedWidth = table.getStartVisibleLeafColumns().reduce((w, c) => w + c.getSize(), 0)
    const fits = pinnedWidth + column.getSize() <= pinLimit
    const groups: MenuItem[][] = [
      [{ label: 'Filter…', icon: 'funnelSimple' }],
      column.getCanSort()
        ? [
            ...(sorted !== 'asc' ? [{ label: 'Sort by ASC', icon: 'arrowUp', onSelect: () => column.toggleSorting(false) } as const] : []),
            ...(sorted !== 'desc' ? [{ label: 'Sort by DESC', icon: 'arrowDown', onSelect: () => column.toggleSorting(true) } as const] : []),
            ...(sorted ? [{ label: 'Unsort', onSelect: () => column.clearSorting() }] : []),
          ]
        : [],
      [
        column.getIsPinned()
          ? { label: 'Unpin', onSelect: () => column.pin(false) }
          : fits
            ? { label: 'Pin to left', icon: 'pin', onSelect: () => column.pin('start') }
            : { label: 'Pin to left', icon: 'pin', disabled: true, description: 'Unpin a column to pin this one' },
        ...(left ? [{ label: 'Move left', icon: 'arrowLeft', onSelect: () => moveColumn(table, id, left.id, 'before') } as const] : []),
        ...(right ? [{ label: 'Move right', icon: 'arrowRight', onSelect: () => moveColumn(table, id, right.id, 'after') } as const] : []),
      ],
      [
        {
          label: 'Hide column',
          icon: 'eyeSlash',
          onSelect: () => {
            const ids = table.getHeaderGroups()[0].headers.map((h) => h.column.id)
            const at = ids.indexOf(id)
            const next = ids[at + 1] ?? ids[at - 1]
            column.toggleVisibility(false)
            requestAnimationFrame(() => focusCell(document.querySelector<HTMLElement>(`.thead .th[data-col="${CSS.escape(next)}"]`)))
          },
        },
        { label: 'Manage columns', icon: 'columns' },
        ...(Object.keys(columnSizing).length
          ? [{ label: 'Reset column widths', icon: 'arrowCounterClockwise', onSelect: () => setColumnSizing(NO_WIDTHS) } as const]
          : []),
      ],
    ]
    return groups.filter((g) => g.length).flatMap((group, g) => group.map((item, i) => ({ ...item, separatorBefore: g > 0 && i === 0 })))
  }
}
