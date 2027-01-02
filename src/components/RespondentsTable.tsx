import type { ReactTable } from '@tanstack/react-table'
import { useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type UIEvent } from 'react'
import type { Respondent } from '@data/respondents'
import type { OrderColumn } from '../table/columnOrder'
import { FEATURES } from '../features'
import { inHeldOrder } from '../table/heldOrder'
import { withTrailing, type ColumnFilterMark, type features } from '../table/respondentsTable'
import { Checkbox } from './Checkbox'
import { useCellRange, type CellRangeHandlers } from '../table/useCellRange'
import { BulkCells, CellsReadOnly, type BulkCell } from './EditableCell'
import { ENTRY_ROW_ID, EntryRow } from './EntryRow'
import { CELL_PEEK, CELL_START, CHECKBOX, GRID_CELL, HEADER_ROW_ID, SELECT_COL_ID, cellFrom, cellMove, focusCell, startsEdit } from './gridCells'
import { filterMarkAnchor } from './FilterPopover'
import { Icon } from './Icon'
import { openedByPointer } from './menuFocus'
import { ADD_COLUMN_ANCHOR } from './NewColumnPopover'
import { IconLabel, TIP_HIDE, TruncatedText, useHoverTooltip } from './Tooltip'
import { isHeaderDragClick, useHeaderDrag } from './useHeaderDrag'

type Table = ReactTable<typeof features, Respondent>
type Header = ReturnType<Table['getHeaderGroups']>[number]['headers'][number]

/**
 * The note under every column's name in its header tooltip: what kind of column it is and how it
 * got into the table, one verb ("Added") for all three, so only the difference changes.
 */
const SEGMENT_HINT = 'Segment column · Added automatically from your segments'
const CUSTOM_HINT = 'Custom column · Added by your team'
const STANDARD_HINT = 'Standard column · Added by default'
const columnHint = (kind: string) => (kind === 'seg' ? SEGMENT_HINT : kind === 'custom' ? CUSTOM_HINT : STANDARD_HINT)

function ariaSort(sorted: false | 'asc' | 'desc'): 'ascending' | 'descending' | 'none' {
  return sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'
}

/**
 * True from a press on a resize handle until just after the button is released. A drag that
 * ends over the same header fires a click on the header (the closest element holding both the
 * press and the release), and that click mustn't sort.
 */
let resizePress = false
function startResizePress() {
  resizePress = true
  const end = () => {
    window.removeEventListener('mouseup', end, true)
    window.removeEventListener('touchend', end, true)
    window.removeEventListener('touchcancel', end, true)
    // The click comes right after the release, before this timer runs.
    setTimeout(() => (resizePress = false))
  }
  window.addEventListener('mouseup', end, true)
  window.addEventListener('touchend', end, true)
  window.addEventListener('touchcancel', end, true)
}

/** ← → resize a column by 10px (Shift: 50px), within its limits. */
function resizeByKey(e: KeyboardEvent, table: Table, column: Header['column']) {
  const step = e.shiftKey ? 50 : 10
  const delta = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0
  if (!delta) return
  e.preventDefault()
  const { minSize = 0, maxSize = Infinity } = column.columnDef
  const size = Math.min(maxSize, Math.max(minSize, column.getSize() + delta))
  table.setColumnSizing((old) => ({ ...old, [column.id]: size }))
}

/**
 * Drag handle on a header's end edge (mouse and touch via TanStack's resize handler), and a
 * window splitter: once focused, arrow keys resize by 10px (Shift: 50px); double-click resets.
 * It isn't a Tab stop (the grid is one): from the keyboard, Alt+← and Alt+→ on the header resize
 * the column. After a click on the handle, Enter or Escape gives the focus back to the header.
 */
function ResizeHandle({ table, header }: { table: Table; header: Header }) {
  const column = header.column
  const ref = useRef<HTMLDivElement>(null)
  const { minSize = 0, maxSize = Infinity } = column.columnDef
  const size = column.getSize()
  if (!column.getCanResize()) return null
  const resizeHandler = header.getResizeHandler()
  const label = String(column.columnDef.header)

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault()
      ref.current?.closest<HTMLElement>('.th')?.focus()
      return
    }
    resizeByKey(e, table, column)
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${label} column`}
      aria-valuenow={size}
      aria-valuemin={minSize}
      aria-valuemax={Number.isFinite(maxSize) ? maxSize : undefined}
      ref={ref}
      tabIndex={-1}
      className={column.getIsResizing() ? 'resize-handle is-resizing' : 'resize-handle'}
      title="Drag to resize · double-click to reset"
      onMouseDown={(e) => {
        startResizePress()
        resizeHandler(e)
      }}
      onTouchStart={(e) => {
        startResizePress()
        resizeHandler(e)
      }}
      onDoubleClick={() => column.resetSize()}
      onKeyDown={onKeyDown}
    />
  )
}

/** The Respondent column: always pinned first, with the row checkboxes unless they are in the number column. */
const ROW_HEADER_ID = 'respondent'

/** Width of the row number column (FEATURES.rowNumberColumn), before every other column. */
const NUMBER_COLUMN_W = 48

/** Width of the "+" after the last column header. */
const ADD_COLUMN_W = 48

/** The "+" after the last column: opens the new column popover (NewColumnPopover). */
function AddColumnHeader({ open, onOpen, tabIndex }: { open: boolean; onOpen: () => void; tabIndex: number }) {
  const { tooltip, show, hide } = useHoverTooltip()
  return (
    <div
      role="columnheader"
      className="th th-add"
      aria-label="Add column"
      data-row={HEADER_ROW_ID}
      data-col={ADD_COLUMN_ANCHOR}
      tabIndex={tabIndex}
      // A click on the button (or the focus coming back to it) leaves the focus on the cell, as with the arrow keys
      onFocus={(e) => e.target !== e.currentTarget && e.currentTarget.focus()}
    >
      <button
        type="button"
        tabIndex={-1}
        className="icon-btn"
        data-menu-anchor={ADD_COLUMN_ANCHOR}
        aria-label="Add column"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={onOpen}
        onMouseEnter={(e) => show(e.currentTarget, 'Add column')}
        onMouseLeave={hide}
      >
        <Icon name="plus" />
      </button>
      {tooltip}
    </div>
  )
}

/** Where a column sticks while scrolling sideways: its offset, and whether it is the last one that sticks. */
type StickyPos = { left: number; edge: boolean }

/**
 * Sticky positions of the pinned columns: Respondent always, then the other pinned columns
 * in order while their total width fits in `limit`. Columns that no longer fit (after a resize
 * or a narrower window) stay pinned but scroll with the table until there is room again.
 */
function stickyPositions(table: Table, limit: number, start: number) {
  const positions = new Map<string, StickyPos>()
  let left = start
  let last: StickyPos | undefined
  for (const column of table.getStartVisibleLeafColumns()) {
    if (column.id !== ROW_HEADER_ID && left + column.getSize() > limit) break
    last = { left, edge: false }
    positions.set(column.id, last)
    left += column.getSize()
  }
  if (last) last.edge = true
  return positions
}

function stickyProps(base: string, sticky: StickyPos | undefined, isRowHeader: boolean) {
  return {
    className: [base, isRowHeader ? 'sticky' : sticky && 'pinned', sticky?.edge && 'pin-edge'].filter(Boolean).join(' '),
    // Respondent sticks at 0 (see .sticky) unless the row number column comes first.
    style: sticky && (!isRowHeader || sticky.left) ? { left: sticky.left } : undefined,
  }
}

function SelectAll({ table, tabIndex = -1 }: { table: Table; tabIndex?: number }) {
  return (
    <Checkbox
      tabIndex={tabIndex}
      checked={table.getIsAllRowsSelected()}
      indeterminate={table.getIsSomeRowsSelected()}
      onCheckedChange={(next) => table.toggleAllRowsSelected(next)}
      aria-label="Select all shown respondents"
    />
  )
}

/** The sort arrow after a header's title. Unsorted, it shows the next direction (ascending), faded, on hover. */
function SortIcon({ sorted }: { sorted: false | 'asc' | 'desc' }) {
  return (
    <span className="th-sort-icon" aria-hidden="true">
      <Icon name={sorted === 'desc' ? 'arrowDownBold' : 'arrowUpBold'} />
    </span>
  )
}

/**
 * On a filtered column, right after its title: the Filters button's icon, always shown (as in the MUI X
 * Data Grid). The tooltip reads the filter out, as Excel's does, and a click opens it.
 */
function FilterMark({ columnId, name, filter }: { columnId: string; name: string; filter: ColumnFilterMark }) {
  const { tooltip, show, hide } = useHoverTooltip()
  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        className="icon-btn th-filter"
        data-menu-anchor={filterMarkAnchor(columnId)}
        aria-label={`Edit filter: ${name}`}
        aria-haspopup={filter.open === undefined ? undefined : 'dialog'}
        aria-expanded={filter.open}
        onClick={() => {
          hide()
          filter.onEdit()
        }}
        onMouseEnter={(e) => show(e.currentTarget, filter.text)}
        onMouseLeave={hide}
      >
        <Icon name="funnelSimple" />
      </button>
      {tooltip}
    </>
  )
}

/** Hides a header cell's hover tooltip (its name, or its icon's label), e.g. on Escape. */
function hideHeaderTip(th: HTMLElement) {
  th.querySelector('.th-name, .th-icon')?.dispatchEvent(new CustomEvent(TIP_HIDE))
}

/**
 * One header cell: sorting, the column menu, resizing and moving. Works like the MUI X Data Grid:
 * a click anywhere on the header sorts (ascending, descending, then unsorted), and dragging it
 * moves the column (see useHeaderDrag).
 */
function HeaderCell({ table, header, sticky, dragged, tabIndex, onDragStart }: {
  table: Table
  header: Header
  /** 0 on the grid's one Tab stop, else -1: the arrow keys move between the cells. */
  tabIndex: number
  sticky?: StickyPos
  /** This column is being dragged to a new place. */
  dragged: boolean
  onDragStart: (e: PointerEvent<HTMLElement>, column: OrderColumn) => void
}) {
  const meta = table.options.meta!
  const column = header.column
  const colMeta = column.columnDef.meta!
  const sorted = column.getIsSorted()
  const canSort = column.getCanSort()
  const isRowHeader = column.id === ROW_HEADER_ID
  const name = String(column.columnDef.header)
  const hasMenu = !isRowHeader
  const descId = `th-desc-${column.id}`
  const keys = [canSort && 'Enter to sort', hasMenu && 'Tab or Alt+Down for column options', column.getCanResize() && 'Alt+Left or Alt+Right to resize'].filter(Boolean).join(', ')
  const filter = meta.columnFilter(column.id)
  const description = [columnHint(colMeta.kind), filter && `Filtered: ${filter.text}`, keys].filter(Boolean).map((s) => `${s}.`).join(' ')
  const filterMark = filter && <FilterMark columnId={column.id} name={name} filter={filter} />
  const base = ['th', colMeta.icon && 'th-icon-col', canSort && 'th-sortable', sorted && 'th-sorted', filter && 'th-filtered', dragged && 'is-col-dragged'].filter(Boolean).join(' ')
  const cellProps = {
    role: 'columnheader',
    'aria-sort': canSort ? ariaSort(sorted) : undefined,
    'data-row': HEADER_ROW_ID,
    'data-col': column.id,
    tabIndex,
    // A short name; the kind of column and the keys are its description
    'aria-label': colMeta.pii ? `${name}, PII` : name,
    'aria-describedby': descId,
    onPointerDown: (e: PointerEvent<HTMLElement>) => onDragStart(e, column),
    // Alt+← and Alt+→ resize the column, as in AG Grid; the grid's own keys leave Alt+arrows alone
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.altKey && e.target === e.currentTarget && column.getCanResize()) resizeByKey(e, table, column)
    },
    // A click on the title, the filter mark or the ⋮ button, or the focus coming back from the column menu, leaves the
    // focus on the cell itself, as with the arrow keys. Without scrolling: a header cut off at the table's
    // edge would jump to the middle under its open menu.
    // Tab from the cell is what puts the focus on the ⋮ button, where it also comes back from the menu it opened.
    onFocus: (e: FocusEvent<HTMLElement>) => {
      const from = e.relatedTarget as Element | null
      if ((e.target as Element).matches('.th-menu') && !openedByPointer() && (from === e.currentTarget || from?.closest('.menu'))) return
      if ((e.target as Element).matches('.th-label, .th-filter, .th-menu')) e.currentTarget.focus({ preventScroll: true })
    },
    ...stickyProps(base, sticky, isRowHeader),
    onClick: canSort
      ? (e: MouseEvent<HTMLElement>) => {
          // The select-all checkbox, the filter mark, the menu button and the resize handle do their own thing,
          // and the end of a resize or move drag isn't a click on the header.
          if (resizePress || isHeaderDragClick() || (e.target as Element).closest('.checkbox, .icon-btn, .resize-handle')) return
          // The third click removes the sort. The hover preview (the next direction, ascending)
          // stays hidden until the pointer or focus leaves, or the arrow would look like a sort.
          if (sorted === 'desc') e.currentTarget.dataset.unsorted = ''
          else delete e.currentTarget.dataset.unsorted
          table.setSorting(sorted === 'desc' ? [] : [{ id: column.id, desc: sorted === 'asc' }])
        }
      : undefined,
    onMouseLeave: canSort ? (e: MouseEvent<HTMLElement>) => delete e.currentTarget.dataset.unsorted : undefined,
    onBlur: (e: FocusEvent<HTMLElement>) => {
      hideHeaderTip(e.currentTarget)
      if (canSort) delete e.currentTarget.dataset.unsorted
    },
  }

  if (isRowHeader) {
    return (
      <div {...cellProps}>
        {!FEATURES.rowNumberColumn && <SelectAll table={table} />}
        {/* No click handler of its own: the click reaches the header's. */}
        <button type="button" className="th-label" tabIndex={-1}>
          <span className="th-text">
            <TruncatedText className="th-name" hint={STANDARD_HINT}>
              <table.FlexRender header={header} />
            </TruncatedText>
            <SortIcon sorted={sorted} />
          </span>
        </button>
        {filterMark}
        <span id={descId} className="sr-only">{description}</span>
        <ResizeHandle table={table} header={header} />
      </div>
    )
  }

  const menuOpen = meta.menu?.type === 'col' && meta.menu.id === column.id
  const hint = columnHint(colMeta.kind)
  const text = (
    <span className="th-text">
      {column.getIsPinned() && (
        <IconLabel className="th-pin" label="Pinned column"><Icon name="pin" small /></IconLabel>
      )}
      {colMeta.icon ? (
        <IconLabel className="th-icon" label={String(column.columnDef.header)} note={hint}><Icon name={colMeta.icon} /></IconLabel>
      ) : (
        <TruncatedText className="th-name" hint={hint}>
          <table.FlexRender header={header} />
        </TruncatedText>
      )}
      {canSort && <SortIcon sorted={sorted} />}
    </span>
  )
  return (
    <div {...cellProps}>
      {canSort ? (
        <button type="button" className="th-label" tabIndex={-1}>{text}</button>
      ) : (
        <span className="th-label">{text}</span>
      )}
      {filterMark}
      {colMeta.pii && <span className="th-pii" title="Personally identifiable information">PII</span>}
      <span id={descId} className="sr-only">{description}</span>
      <button
        type="button"
        tabIndex={-1}
        className="icon-btn th-menu"
        data-menu-anchor={`col:${column.id}`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`Column options: ${String(column.columnDef.header)}`}
        onClick={() => meta.onToggleMenu({ type: 'col', id: column.id })}
      >
        <Icon name="dotsVerticalBold" />
      </button>
      <ResizeHandle table={table} header={header} />
    </div>
  )
}

/**
 * Keys on a body cell, like the MUI X Data Grid: the arrows, Home and End move between cells;
 * Enter, F2 or typing starts editing an editable cell (not when the user can only view the grid). Space shows every tag of a cell whose tags
 * don't all fit. On other cells Enter and Space press the cell's button; in the Respondent cell Enter, Shift+F10
 * or the menu key opens the row actions ("Open details" is one of them, in a release with the details drawer),
 * and Tab moves into the cell, onto the button that opens them. Rows are picked only in the row number column, with Space on its checkbox.
 * On a header cell (like AG Grid and MUI X): Enter sorts, Tab moves onto the ⋮ button, Alt+↓, Ctrl+Enter or Shift+F10 opens the
 * column menu, Alt+← and Alt+→ resize the column (see HeaderCell), and Escape hides the hover tooltip. The checkboxes in the row
 * number column get the focus themselves, so Space works on them as usual.
 */
function onCellKeyDown(e: KeyboardEvent<HTMLDivElement>) {
  // Keys a control in the cell already handled (e.g. the arrows on a focused resize handle)
  if (e.defaultPrevented) return
  const target = e.target as HTMLElement
  const td = target.closest<HTMLElement>(GRID_CELL)
  // Text fields and the cell menus (portals, outside the cell) handle their own keys.
  if (!td || target.matches('input:not([type="checkbox"])')) return
  const onCell = target === td
  const editor = td.querySelector<HTMLElement>(':scope > .cell-edit:not(.is-readonly)')
  if (editor && onCell && startsEdit(e)) {
    e.preventDefault()
    editor.dispatchEvent(new CustomEvent(CELL_START, { detail: e.key }))
    return
  }
  const move = cellMove(e)
  if (move) {
    e.preventDefault()
    focusCell(cellFrom(td, move))
    return
  }
  // A button inside the cell has focus after a click: Enter and Space work on it as usual.
  if (!onCell) return
  const press = (selector: string) => {
    e.preventDefault()
    td.querySelector<HTMLElement>(selector)?.click()
  }
  /** Tab goes into the cell, onto its ⋮ button; from there Tab leaves the grid and Shift+Tab comes back to the cell. */
  const focusMenuButton = (selector: string) => {
    const button = td.querySelector<HTMLElement>(selector)
    if (!button) return
    e.preventDefault()
    button.focus({ preventScroll: true })
  }
  if (td.dataset.row === HEADER_ROW_ID) {
    if (e.key === 'Escape') hideHeaderTip(td)
    else if (e.key === ' ' && td.querySelector(CHECKBOX)) press(CHECKBOX)
    else if (td.classList.contains('th-add')) {
      if (e.key === 'Enter' || e.key === ' ') press('button')
    } else if (
      (e.altKey && e.key === 'ArrowDown') ||
      ((e.ctrlKey || e.metaKey) && e.key === 'Enter') ||
      e.key === 'ContextMenu' ||
      (e.shiftKey && e.key === 'F10')
    ) {
      hideHeaderTip(td)
      press('.th-menu')
    } else if (e.key === 'Enter' && td.classList.contains('th-sortable')) {
      e.preventDefault()
      td.click()
    } else if (e.key === 'Tab' && !e.shiftKey) focusMenuButton('.th-menu')
    return
  }
  const tags = td.querySelector<HTMLElement>('.chip-list[data-overflow]')
  if (td.classList.contains('row-head')) {
    if (e.key === ' ') press(CHECKBOX)
  } else if (td.classList.contains('sticky')) {
    if (e.key === 'Enter' || e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) press('.row-menu')
    else if (e.key === 'Tab' && !e.shiftKey) focusMenuButton('.row-menu')
  } else if (e.key === ' ' && tags) {
    // Tags that don't all fit: Space shows every one, like the MUI X Data Grid's multi-select cells.
    e.preventDefault()
    tags.dispatchEvent(new CustomEvent(CELL_PEEK))
  } else if (e.key === 'Enter' || e.key === ' ') {
    press('button')
  }
}

/** Height of a skeleton row (44px cell plus its 1px rule). */
const SKELETON_ROW_H = 45
/** Skeleton rows before the table's height is known. */
const SKELETON_ROWS_FALLBACK = 12

/**
 * `pinLimit` is the most width pinned columns may take; `onWidthChange` reports the visible
 * width of the scroll area. `onScrolledChange` reports whether the table is scrolled away from its top.
 * `loading` shows skeleton rows in place of the rows: as many as fill the visible area (as MUI X's
 * skeleton overlay), and no more than `loadingCount` when that is known (3 respondents, 3 rows). `emptyState` is the overlay shown when no
 * row is left (as AG Grid's "no matching rows" and MUI X's "no results" overlays): centred in the
 * body under the header, without the entry row. With none, an empty table shows just its entry row.
 */
export function RespondentsTable({
  table,
  pinLimit,
  onWidthChange,
  onScrolledChange,
  loading = false,
  loadingCount,
  emptyState,
  addColumn,
  bulkCell,
  cellRange,
}: {
  table: Table
  pinLimit: number
  onWidthChange?: (width: number) => void
  onScrolledChange?: (scrolled: boolean) => void
  loading?: boolean
  /** How many respondents are loading, when known beforehand: caps the skeleton rows. */
  loadingCount?: number
  emptyState?: ReactNode
  /** The "+" after the last column header, to add a column; left out when people can't add one. */
  addColumn?: { open: boolean; onOpen: () => void }
  /** Prototype-only (see prototype/bulkEditVersion): the cells whose edit changes several respondents. */
  bulkCell?: (td: HTMLElement | null) => BulkCell | null
  /** Prototype-only: blocks of cells can be selected, copied, pasted and filled. */
  cellRange?: CellRangeHandlers
}) {
  const meta = table.options.meta!
  const scrollRef = useRef<HTMLDivElement>(null)
  useCellRange(scrollRef, cellRange)
  // Hysteresis: "scrolled" once past 24px, back only at the very top, so small moves near
  // the top don't flip it back and forth.
  const scrolled = useRef(false)
  /** Scrolled sideways: the edge of the pinned area shows a shadow. */
  const [scrolledX, setScrolledX] = useState(false)
  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const x = e.currentTarget.scrollLeft > 0
    if (x !== scrolledX) setScrolledX(x)
    const top = e.currentTarget.scrollTop
    const next = scrolled.current ? top >= 1 : top > 24
    if (next === scrolled.current) return
    scrolled.current = next
    onScrolledChange?.(next)
  }

  /** Visible width of the scroll area: the empty state spans it, so it stays centred when the grid is wider. */
  const [viewWidth, setViewWidth] = useState<number | null>(null)
  /** Visible height of the body, under the header: how many skeleton rows fill it. */
  const [bodyHeight, setBodyHeight] = useState<number | null>(null)
  /** Height of the sticky header: rows reached with the keyboard scroll clear of it. */
  const [headHeight, setHeadHeight] = useState(0)
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const head = el.querySelector<HTMLElement>('.thead-group')
    const observer = new ResizeObserver(() => {
      const headH = head?.offsetHeight ?? 0
      setHeadHeight(headH)
      setViewWidth(el.clientWidth)
      // Capped by the window: on short screens the table isn't boxed, and its height follows its rows.
      const visible = Math.min(el.clientHeight, window.innerHeight - Math.max(0, el.getBoundingClientRect().top))
      setBodyHeight(visible - headH)
      onWidthChange?.(el.clientWidth)
    })
    observer.observe(el)
    if (head) observer.observe(head)
    return () => observer.disconnect()
  }, [onWidthChange])

  // Headers and cells come in pinning order (pinned columns first), so the grid tracks follow the headers.
  const headers = table.getHeaderGroups()[0].headers
  const numbered = FEATURES.rowNumberColumn
  const numberWidth = numbered ? NUMBER_COLUMN_W : 0
  const sticky = stickyPositions(table, pinLimit, numberWidth)
  // Column widths come from TanStack sizing state. A trailing 1fr track fills any
  // leftover width, so the header still spans the card when columns are narrow. Body rows
  // (--body-cols) end at the last column, like Airtable's: under the "+" and to its right
  // there are no cells, lines or row fills, only the header.
  const addWidth = addColumn ? ADD_COLUMN_W : 0
  const bodyCols = `${numbered ? `${NUMBER_COLUMN_W}px ` : ''}${headers.map((h) => `${h.column.getSize()}px`).join(' ')}`
  const tableStyle = {
    '--grid-cols': `${bodyCols}${addColumn ? ` ${ADD_COLUMN_W}px` : ''} minmax(0, 1fr)`,
    '--body-cols': bodyCols,
    minWidth: `${table.getTotalSize() + numberWidth + addWidth}px`,
  } as CSSProperties
  const rows = loading ? [] : withTrailing(inHeldOrder(table.getRowModel().rows, meta.heldOrder), meta.trailingIds)
  const fitRows = bodyHeight ? Math.max(1, Math.ceil(bodyHeight / SKELETON_ROW_H)) : SKELETON_ROWS_FALLBACK
  const skeletonRows = loadingCount === undefined ? fitRows : Math.max(1, Math.min(loadingCount, fitRows))
  const emptyOverlay = !loading && rows.length === 0 && emptyState ? emptyState : null
  const isResizing = table.state.columnResizing.isResizingColumn !== false

  // The grid is one Tab stop: the last focused cell, or the first cell when that one is gone.
  const [active, setActive] = useState<{ row: string; col: string } | null>(null)
  const activeShown =
    active &&
    (active.row === ENTRY_ROW_ID || active.row === HEADER_ROW_ID || rows.some((row) => row.id === active.row)) &&
    ((numbered && active.col === SELECT_COL_ID) ||
      (active.row === HEADER_ROW_ID && !!addColumn && active.col === ADD_COLUMN_ANCHOR) ||
      headers.some((h) => h.column.id === active.col))
  const tabStop = activeShown ? active : { row: rows[0]?.id ?? ENTRY_ROW_ID, col: headers[0].column.id }
  /** Rows can be picked (not in a release without bulk actions). */
  const pickable = table.options.enableRowSelection !== false
  const headerTab = (col: string) => (tabStop.row === HEADER_ROW_ID && tabStop.col === col ? 0 : -1)
  const onCellFocus = (e: FocusEvent<HTMLDivElement>) => {
    const td = (e.target as Element).closest<HTMLElement>(GRID_CELL)
    if (!td) return
    const { row, col } = td.dataset as { row: string; col: string }
    if (row !== active?.row || col !== active?.col) setActive({ row, col })
  }
  // Cells reached with the keyboard scroll clear of the pinned columns
  const pinnedWidth = headers.reduce((w, h) => {
    const pos = sticky.get(h.column.id)
    return pos ? Math.max(w, pos.left + h.column.getSize()) : w
  }, 0)

  const { draggingId, onHeaderPointerDown, overlay } = useHeaderDrag(table, scrollRef, pinnedWidth)

  const entryColumns = headers.map((h) => ({
    id: h.column.id,
    ...stickyProps('td', sticky.get(h.column.id), h.column.id === ROW_HEADER_ID),
    tabIndex: tabStop.row === ENTRY_ROW_ID && tabStop.col === h.column.id ? 0 : -1,
  }))

  return (
    <div ref={scrollRef} className="table-scroll" style={{ scrollPaddingTop: headHeight, scrollPaddingLeft: pinnedWidth }} onScroll={onScroll}>
      {overlay}
      <div
        role="grid"
        className={['tbl', emptyOverlay && 'has-overlay', isResizing && 'is-resizing', scrolledX && 'is-scrolled-x', draggingId && 'is-moving-col'].filter(Boolean).join(' ')}
        aria-labelledby="list-h"
        aria-busy={loading || undefined}
        style={tableStyle}
        onFocus={onCellFocus}
        onKeyDown={onCellKeyDown}
      >
        <div role="rowgroup" className="thead-group">
          {/* Columns are not grouped, so there is a single header row. */}
          <div role="row" className="tr thead">
            {numbered && (
              pickable ? (
                <div role="columnheader" className="row-head" aria-label="Selection" data-row={HEADER_ROW_ID} data-col={SELECT_COL_ID}>
                  <SelectAll table={table} tabIndex={headerTab(SELECT_COL_ID)} />
                </div>
              ) : (
                <div role="columnheader" className="row-head" aria-label="Row number" data-row={HEADER_ROW_ID} data-col={SELECT_COL_ID} tabIndex={headerTab(SELECT_COL_ID)} />
              )
            )}
            {headers.map((header) => (
              <HeaderCell
                key={header.id}
                table={table}
                header={header}
                sticky={sticky.get(header.column.id)}
                dragged={draggingId === header.column.id}
                tabIndex={headerTab(header.column.id)}
                onDragStart={onHeaderPointerDown}
              />
            ))}
            {addColumn && <AddColumnHeader {...addColumn} tabIndex={headerTab(ADD_COLUMN_ANCHOR)} />}
          </div>
        </div>

        <div
          role="rowgroup"
          className="tbody"
        >
          <CellsReadOnly.Provider value={meta.readOnly}>
          <BulkCells.Provider value={bulkCell}>
          {loading &&
            Array.from({ length: skeletonRows }, (_, i) => (
              <div key={i} role="row" className="tr is-skeleton" aria-hidden="true">
                {numbered && <div className="row-head" />}
                {headers.map((h) => (
                  <div key={h.id} {...stickyProps('td', sticky.get(h.column.id), h.column.id === ROW_HEADER_ID)}>
                    <span className="skeleton-bar" />
                    {/* The Respondent cell keeps room for its row menu button, so the bar covers only the name's space */}
                    {h.column.id === ROW_HEADER_ID && <span className="skeleton-menu-space" />}
                  </div>
                ))}
              </div>
            ))}
          {emptyOverlay && (
            <div role="row" className="empty-row">
              <div role="gridcell" className="empty-state" style={{ width: viewWidth ?? '100%' }}>
                {emptyOverlay}
              </div>
            </div>
          )}
          {rows.map((row) => (
            <div
              key={row.id}
              role="row"
              className={['tr', row.id === meta.selectedId && 'is-selected', row.getIsSelected() && 'is-picked'].filter(Boolean).join(' ')}
              // Selected = picked with its checkbox; the row open in Respondent details is the current one
              aria-selected={row.getIsSelected()}
              aria-current={row.id === meta.selectedId || undefined}
            >
              {numbered && (
                // Reached with the arrow keys like the data cells: its checkbox gets the focus (see focusCell).
                // Without row picking (V1) it holds just the number, like the entry row's.
                pickable ? (
                <div role="gridcell" className="row-head" data-row={row.id} data-col={SELECT_COL_ID}>
                  <span className="row-select">
                    <Checkbox
                      tabIndex={tabStop.row === row.id && tabStop.col === SELECT_COL_ID ? 0 : -1}
                      checked={row.getIsSelected()}
                      onCheckedChange={(next) => row.toggleSelected(next)}
                      aria-label={`Select ${row.original.name}`}
                    />
                    <span className="row-num" aria-hidden="true" />
                  </span>
                </div>
                ) : (
                  <div role="gridcell" className="row-head" data-row={row.id} data-col={SELECT_COL_ID} tabIndex={tabStop.row === row.id && tabStop.col === SELECT_COL_ID ? 0 : -1}>
                    <span className="row-num" aria-hidden="true" />
                  </div>
                )
              )}
              {row.getVisibleCells().map((cell) => {
                const isRowHeader = cell.column.id === ROW_HEADER_ID
                return (
                  <div
                    key={cell.id}
                    role={isRowHeader ? 'rowheader' : 'gridcell'}
                    data-row={row.id}
                    data-col={cell.column.id}
                    tabIndex={tabStop && tabStop.row === row.id && tabStop.col === cell.column.id ? 0 : -1}
                    {...stickyProps('td', sticky.get(cell.column.id), isRowHeader)}
                  >
                    <table.FlexRender cell={cell} />
                  </div>
                )
              })}
            </div>
          ))}
          {!loading && !emptyOverlay && !meta.readOnly && (
            <EntryRow
              columns={entryColumns}
              numbered={numbered}
              headTabIndex={tabStop.row === ENTRY_ROW_ID && tabStop.col === SELECT_COL_ID ? 0 : -1}
              meta={meta}
            />
          )}
          </BulkCells.Provider>
          </CellsReadOnly.Provider>
        </div>
      </div>
    </div>
  )
}
