import type { KeyboardEvent } from 'react'

/**
 * Cell navigation in the respondents grid, like the MUI X Data Grid and AG Grid: the header
 * cells (`.th`) and the body cells (`.td`) are one grid of `.tr` rows, the grid is a single Tab
 * stop, and the focused cell is the selected one.
 */
export type CellMove = 'up' | 'down' | 'left' | 'right' | 'rowStart' | 'rowEnd' | 'first' | 'last'

/** Sent to a cell's `.cell-edit` element to start editing; `detail` is the key pressed, or 'click'. */
export const CELL_START = 'cellstart'

/** Sent to a cell's `.chip-list` (Space) to show or hide every tag when some don't fit. */
export const CELL_PEEK = 'cellpeek'

/** `data-col` of the row number cell (FEATURES.rowNumberColumn), where the row's checkbox is. */
export const SELECT_COL_ID = 'row-select'

/** The checkbox in a cell's `.checkbox` slot: the DS one, a Radix button. */
export const CHECKBOX = '.checkbox [role="checkbox"]'

/** `data-row` of the header cells. */
export const HEADER_ROW_ID = 'header'

/** A cell the arrow keys reach: a header cell, a data cell, or a row's number cell with its checkbox. */
export const GRID_CELL = '.th[data-row], .td[data-row], .row-head[data-row]'

const cellsOf = (row: Element) => Array.from(row.children).filter((c): c is HTMLElement => c.matches(GRID_CELL))

/**
 * Scrolls the table only as far as it takes to show a cell: one row down moves it one row. The browser's
 * own scroll on focus centres the cell instead, which jumps several rows and loses the reader's place.
 */
export function revealCell(el: HTMLElement) {
  const cell = el.closest<HTMLElement>(GRID_CELL) ?? el
  const scroller = cell.closest<HTMLElement>('.table-scroll')
  const top = scroller?.scrollTop ?? 0
  const left = scroller?.scrollLeft ?? 0
  cell.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  if (!scroller) return
  // The header and the pinned columns are always in view, so reaching them doesn't scroll that way.
  if (cell.closest('.thead-group')) scroller.scrollTop = top
  if (cell.matches('.sticky, .pinned, .row-head')) scroller.scrollLeft = left
}

/**
 * Focuses a cell. A row number cell holds one control, its checkbox, which gets the focus itself
 * (as the WAI-ARIA grid pattern does for a cell with a single widget), so screen readers say its state.
 */
export function focusCell(cell: HTMLElement | null) {
  if (!cell) return
  const target = cell.classList.contains('row-head') ? (cell.querySelector<HTMLElement>(CHECKBOX) ?? cell) : cell
  target.focus({ preventScroll: true })
  revealCell(cell)
}

/** The respondents grid's one Tab stop: the last cell used, or the first one when that cell is gone. */
export const gridTabStop = () => document.querySelector<HTMLElement>('.tbl [tabindex="0"]')

/** The cell a move lands on, or null at the grid's edge. */
export function cellFrom(td: Element, move: CellMove): HTMLElement | null {
  const row = td.parentElement!
  // The header row and the body rows, in order: ↑ from the first row reaches the headers.
  const rows = Array.from(row.closest('[role="grid"]')!.querySelectorAll('.tr'))
  const firstBody = rows.findIndex((r) => !r.classList.contains('thead'))
  const r = rows.indexOf(row)
  const cells = cellsOf(row)
  const c = cells.indexOf(td as HTMLElement)
  const at = (ri: number, ci: number) => (rows[ri] ? (cellsOf(rows[ri])[ci] ?? null) : null)
  switch (move) {
    case 'up': return at(r - 1, c)
    case 'down': return at(r + 1, c)
    case 'left': return cells[c - 1] ?? null
    case 'right': return cells[c + 1] ?? null
    case 'rowStart': return cells[0]
    case 'rowEnd': return cells[cells.length - 1]
    case 'first': return at(firstBody, 0)
    case 'last': return at(rows.length - 1, cellsOf(rows[rows.length - 1]).length - 1)
  }
}

/** Arrow keys move one cell; Home and End go to the row's ends, with Ctrl to the grid's. */
export function cellMove(e: KeyboardEvent): CellMove | null {
  if (e.altKey) return null
  const ctrl = e.ctrlKey || e.metaKey
  switch (e.key) {
    case 'ArrowUp': return 'up'
    case 'ArrowDown': return 'down'
    case 'ArrowLeft': return 'left'
    case 'ArrowRight': return 'right'
    case 'Home': return ctrl ? 'first' : 'rowStart'
    case 'End': return ctrl ? 'last' : 'rowEnd'
    default: return null
  }
}

/** Keys that start editing a cell: Enter, F2, Backspace or Delete (they clear it), a printable key, Alt+↓. */
export function startsEdit(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === 'F2' || e.key === 'Backspace' || e.key === 'Delete') return true
  if (e.altKey && e.key === 'ArrowDown') return true
  return e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey
}

/** How an edit ended, and where focus goes next: Enter the cell below, Tab the next cell, Escape stays. */
export type EditEnd = 'enter' | 'tab' | 'shiftTab' | 'escape'

export function focusAfterEdit(td: HTMLElement | null, how: EditEnd) {
  if (!td) return
  const next = how === 'enter' ? cellFrom(td, 'down') : how === 'tab' ? cellFrom(td, 'right') : how === 'shiftTab' ? cellFrom(td, 'left') : null
  focusCell(next ?? td)
}
