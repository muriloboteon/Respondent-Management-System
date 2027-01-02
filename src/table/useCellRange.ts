import { useLayoutEffect, useRef, type RefObject } from 'react'
import { ENTRY_ROW_ID } from '../components/EntryRow'
import { revealCell } from '../components/gridCells'

/** The selected cells: a rectangle, as the ids of its rows and columns in the order on screen. */
export interface CellSelection {
  rows: string[]
  cols: string[]
}

export interface CellRangeHandlers {
  /** Where the selection is kept for the page; null with no cell selected. */
  selection: RefObject<CellSelection | null>
  /** Whether any of these columns can be filled: the corner handle shows only then. */
  canWrite: (cols: string[]) => boolean
  /** The text to copy. */
  onCopy: (cells: CellSelection) => string
  /** `rowsFrom`, `colsFrom`: every row and column from the selection's first cell on. Returns the cells pasted over. */
  onPaste: (cells: CellSelection, text: string, rowsFrom: string[], colsFrom: string[]) => CellSelection
  /** Repeats the cells over the target rows, listed from the nearest one; `up`: they are above the cells. */
  onFill: (cells: CellSelection, targets: string[], up: boolean) => void
  onClear: (cells: CellSelection) => void
  onUndo: () => void
}

type Pos = { row: string; col: string }
/** A rectangle between two cells; `cell` is the one with the focus. */
type Range = { anchor: Pos; head: Pos; cell: Pos }

const BODY_CELL = '.tbody .td[data-row][data-col]'
/** The corner handle's size: a press this close to the cell's corner drags it. */
const HANDLE = 10
/** How far from the table's edge a drag starts scrolling it, and how fast. */
const SCROLL_STEP = 12

const same = (a: Pos, b: Pos) => a.row === b.row && a.col === b.col

/**
 * Selecting a block of cells in the respondents grid, as in a spreadsheet: drag or Shift+click, or Shift with
 * the arrows (with Ctrl, to the table's end). Then copy and paste, Ctrl+D fills down, Delete clears,
 * the corner handle fills the rows it is dragged over, and Escape goes back to one cell.
 *
 * It works on the page's elements, not in React's state: a drag would otherwise draw the whole table on
 * every cell it passes. It follows the rows as they are on screen, also when an edit holds their order
 * (see heldOrder.ts), which TanStack's own cell selection doesn't know about.
 */
export function useCellRange(root: RefObject<HTMLElement | null>, handlers: CellRangeHandlers | undefined) {
  const latest = useRef(handlers)
  latest.current = handlers
  const range = useRef<Range | null>(null)
  const paint = useRef(() => {})
  const enabled = !!handlers

  useLayoutEffect(() => {
    const el = root.current
    if (!el || !enabled) return
    const selection = latest.current!.selection

    const bodyCell = (target: EventTarget | null) => {
      const td = target instanceof Element ? target.closest<HTMLElement>(BODY_CELL) : null
      return td && el.contains(td) && td.dataset.row !== ENTRY_ROW_ID ? td : null
    }
    const posOf = (td: HTMLElement): Pos => ({ row: td.dataset.row!, col: td.dataset.col! })
    const cellAt = ({ row, col }: Pos) => el.querySelector<HTMLElement>(`.tbody .td[data-row="${CSS.escape(row)}"][data-col="${CSS.escape(col)}"]`)
    const allRows = () =>
      Array.from(el.querySelectorAll<HTMLElement>('.tbody .td[data-col="respondent"]'), (td) => td.dataset.row!).filter((id) => id !== ENTRY_ROW_ID)
    const allCols = () => Array.from(el.querySelectorAll<HTMLElement>('.thead .th[data-col]:not(.th-add)'), (th) => th.dataset.col!)
    const between = (ids: string[], a: string, b: string) => {
      const from = ids.indexOf(a)
      const to = ids.indexOf(b)
      return from < 0 || to < 0 ? [] : ids.slice(Math.min(from, to), Math.max(from, to) + 1)
    }
    const selected = (): CellSelection | null => {
      const r = range.current
      if (!r) return null
      const rows = between(allRows(), r.anchor.row, r.head.row)
      const cols = between(allCols(), r.anchor.col, r.head.col)
      return rows.length && cols.length ? { rows, cols } : null
    }
    const isBlock = (s: CellSelection | null): s is CellSelection => !!s && s.rows.length * s.cols.length > 1

    /** Marks the selected cells and, while the handle is dragged, the rows it would fill (see app.css). */
    const draw = (fill: string[] = []) => {
      for (const td of el.querySelectorAll<HTMLElement>('[data-range], [data-range-corner], [data-fill]')) {
        delete td.dataset.range
        delete td.dataset.rangeCorner
        delete td.dataset.fill
      }
      const cells = selected()
      // Its row or column left the table
      if (!cells) range.current = null
      selection.current = cells
      if (!cells) return
      const { rows, cols } = cells
      if (isBlock(cells)) {
        rows.forEach((row, r) =>
          cols.forEach((col, c) => {
            const edges = ['in', r === 0 && 't', r === rows.length - 1 && 'b', c === 0 && 'l', c === cols.length - 1 && 'r']
            const td = cellAt({ row, col })
            if (td) td.dataset.range = edges.filter(Boolean).join(' ')
          }),
        )
      }
      for (const row of fill) for (const col of cols) cellAt({ row, col })?.setAttribute('data-fill', '')
      const corner = cellAt({ row: rows[rows.length - 1], col: cols[cols.length - 1] })
      if (corner && latest.current?.canWrite(cols)) corner.dataset.rangeCorner = ''
    }
    paint.current = () => draw()

    const selectOne = (pos: Pos) => {
      range.current = { anchor: pos, head: pos, cell: pos }
      draw()
    }
    const selectBlock = (cells: CellSelection) => {
      const r = range.current
      if (!r || !cells.rows.length || !cells.cols.length) return
      range.current = {
        anchor: { row: cells.rows[0], col: cells.cols[0] },
        head: { row: cells.rows[cells.rows.length - 1], col: cells.cols[cells.cols.length - 1] },
        cell: r.cell,
      }
      draw()
    }

    let stopDrag: (() => void) | null = null
    /** Follows the pointer until the button is released, scrolling the table when it goes past its edges. */
    const drag = (e: MouseEvent, onOver: (pos: Pos) => void, onEnd?: () => void) => {
      let { clientX: x, clientY: y } = e
      let moved = false
      let frame = 0
      const step = () => {
        frame = 0
        const box = el.getBoundingClientRect()
        const head = el.querySelector('.thead-group')?.getBoundingClientRect().bottom ?? box.top
        const right = box.left + el.clientWidth
        const bottom = Math.min(box.top + el.clientHeight, window.innerHeight)
        const dx = x > right ? SCROLL_STEP : x < box.left ? -SCROLL_STEP : 0
        const dy = y > bottom ? SCROLL_STEP : y < head ? -SCROLL_STEP : 0
        if (dx || dy) el.scrollBy(dx, dy)
        const over = document.elementFromPoint(
          Math.max(box.left + 2, Math.min(x, right - 2)),
          Math.max(head + 2, Math.min(y, bottom - 2)),
        )
        const td = bodyCell(over)
        if (td) onOver(posOf(td))
        if (dx || dy) frame = requestAnimationFrame(step)
      }
      const onMove = (m: MouseEvent) => {
        // Released outside the window
        if (!(m.buttons & 1)) return stop()
        x = m.clientX
        y = m.clientY
        moved = true
        if (!frame) frame = requestAnimationFrame(step)
      }
      const stop = () => {
        cancelAnimationFrame(frame)
        document.removeEventListener('mousemove', onMove)
        document.removeEventListener('mouseup', stop)
        stopDrag = null
        if (moved) onEnd?.()
      }
      stopDrag = stop
      document.addEventListener('mousemove', onMove)
      document.addEventListener('mouseup', stop)
    }

    const startFill = (e: MouseEvent) => {
      const cells = selected()
      if (!cells) return
      const ids = allRows()
      const first = ids.indexOf(cells.rows[0])
      const last = ids.indexOf(cells.rows[cells.rows.length - 1])
      let targets: string[] = []
      let up = false
      drag(
        e,
        ({ row }) => {
          const at = ids.indexOf(row)
          up = at < first
          targets = at > last ? ids.slice(last + 1, at + 1) : up ? ids.slice(at, first).reverse() : []
          draw(targets)
        },
        () => {
          draw()
          if (!targets.length) return
          latest.current?.onFill(cells, targets, up)
          selectBlock({ rows: up ? [...[...targets].reverse(), ...cells.rows] : [...cells.rows, ...targets], cols: cells.cols })
        },
      )
    }

    /** A press on the caret or pencil of a selected cell edits the whole selection, so it stays. */
    let hold = false
    const onMouseDown = (e: MouseEvent) => {
      const td = bodyCell(e.target)
      const target = e.target as Element
      if (e.button !== 0 || !td || target.closest('input')) return
      if (td.dataset.rangeCorner !== undefined && target === td) {
        const box = td.getBoundingClientRect()
        if (box.right - e.clientX <= HANDLE && box.bottom - e.clientY <= HANDLE) {
          // The focus stays where it is
          e.preventDefault()
          return startFill(e)
        }
      }
      const pos = posOf(td)
      if (e.shiftKey && range.current) {
        e.preventDefault()
        range.current = { ...range.current, head: pos }
        draw()
      } else if (target.closest('.cell-edit-trail') && td.dataset.range !== undefined) {
        hold = true
        setTimeout(() => (hold = false))
        return
      } else if (target.closest('button')) return
      else selectOne(pos)
      drag(e, (over) => {
        if (!range.current || same(over, range.current.head)) return
        range.current = { ...range.current, head: over }
        draw()
      })
    }

    const onFocusIn = (e: FocusEvent) => {
      const td = bodyCell(e.target)
      if (td) {
        const pos = posOf(td)
        if (range.current && same(pos, range.current.cell)) return
        // The caret of another selected cell: the focus moves, the selection stays
        if (hold && range.current) range.current = { ...range.current, cell: pos }
        else selectOne(pos)
      } else {
        // A header, a checkbox or the entry row
        range.current = null
        draw()
      }
    }

    const arrow = (key: string, toEnd: boolean) => {
      const r = range.current!
      const rows = allRows()
      const cols = allCols()
      const move = (ids: string[], id: string, by: number) =>
        toEnd ? (by < 0 ? ids[0] : ids[ids.length - 1]) : (ids[ids.indexOf(id) + by] ?? id)
      const head =
        key === 'ArrowUp' || key === 'ArrowDown'
          ? { ...r.head, row: move(rows, r.head.row, key === 'ArrowUp' ? -1 : 1) }
          : { ...r.head, col: move(cols, r.head.col, key === 'ArrowLeft' ? -1 : 1) }
      range.current = { ...r, head }
      draw()
      const td = cellAt(head)
      if (td) revealCell(td)
    }

    // Before the grid's own keys (see onCellKeyDown), which leave alone what was handled here.
    const onKeyDown = (e: KeyboardEvent) => {
      const td = bodyCell(e.target)
      if (!td || e.target !== td || e.altKey) return
      const cells = selected()
      if (!cells || !latest.current) return
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      if (e.shiftKey && e.key.startsWith('Arrow')) arrow(e.key, mod)
      else if (mod && !e.shiftKey && key === 'd') {
        if (cells.rows.length > 1) latest.current.onFill({ rows: cells.rows.slice(0, 1), cols: cells.cols }, cells.rows.slice(1), false)
      } else if (mod && !e.shiftKey && key === 'c') {
        // Written here: with no text selected, browsers don't always send a copy event
        void navigator.clipboard?.writeText(latest.current.onCopy(cells)).catch(() => {})
      } else if (mod && !e.shiftKey && key === 'z') latest.current.onUndo()
      else if ((e.key === 'Delete' || e.key === 'Backspace') && isBlock(cells)) latest.current.onClear(cells)
      else if (e.key === 'Escape' && isBlock(cells)) selectOne(range.current!.cell)
      else return
      e.preventDefault()
      e.stopPropagation()
    }

    const onPaste = (e: ClipboardEvent) => {
      // The event's own target can be the page when nothing on it takes text
      const active = document.activeElement
      const td = bodyCell(active)
      const cells = selected()
      if (e.defaultPrevented || !td || active !== td || !cells || !latest.current) return
      const text = e.clipboardData?.getData('text/plain') ?? ''
      if (!text) return
      e.preventDefault()
      const rows = allRows()
      const cols = allCols()
      selectBlock(latest.current.onPaste(cells, text, rows.slice(rows.indexOf(cells.rows[0])), cols.slice(cols.indexOf(cells.cols[0]))))
    }

    el.dataset.cellRange = ''
    el.addEventListener('mousedown', onMouseDown)
    el.addEventListener('focusin', onFocusIn)
    el.addEventListener('keydown', onKeyDown)
    document.addEventListener('paste', onPaste)
    return () => {
      stopDrag?.()
      el.removeEventListener('mousedown', onMouseDown)
      el.removeEventListener('focusin', onFocusIn)
      el.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('paste', onPaste)
      range.current = null
      draw()
      delete el.dataset.cellRange
      paint.current = () => {}
    }
  }, [enabled, root])

  // Rows and columns can come, go and move on any render.
  useLayoutEffect(() => paint.current())
}
