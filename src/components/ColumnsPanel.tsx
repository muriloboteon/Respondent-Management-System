import type { ReactTable } from '@tanstack/react-table'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Respondent } from '@data/respondents'
import { canMoveColumn, moveColumn, orderedColumns, sameZone, type OrderColumn } from '../table/columnOrder'
import type { features } from '../table/respondentsTable'
import { Checkbox } from './Checkbox'
import { CHECKBOX } from './gridCells'
import { Icon } from './Icon'
import { openedByPointer } from './menuFocus'
import { Tag } from './Tag'
import { TruncatedText } from './Tooltip'

type Table = ReactTable<typeof features, Respondent>
type Drop = { id: string; place: 'before' | 'after' }

/** The "All columns" row, first in the list. */
const ALL = 'all-columns'

/** How close to the panel's top or bottom edge a drag scrolls it, and by how much per move. */
const EDGE = 32
const EDGE_STEP = 12

const nameOf = (c: OrderColumn) => String(c.columnDef.header)

/** A value that shows nothing in its cell: none, an empty text, or no tags. */
const isBlank = (v: unknown) => v == null || v === '' || (Array.isArray(v) && v.length === 0)

/**
 * A column no respondent has a value in, counting every respondent (not only those the search
 * and filters show), so a search doesn't make columns look empty. Columns without values yet
 * (such as Pre-work) are empty too.
 */
function isEmptyColumn(table: Table, column: OrderColumn) {
  const read = column.accessorFn
  if (!read) return true
  return table.options.data.every((r, i) => isBlank(read(r, i)))
}

/** Shown columns that could be hidden and have no values. */
const emptyShownColumns = (table: Table) =>
  orderedColumns(table).filter((c) => c.getCanHide() && c.getIsVisible() && isEmptyColumn(table, c))

const setShown = (table: Table, list: OrderColumn[], shown: boolean) =>
  table.setColumnVisibility((v) => ({ ...v, ...Object.fromEntries(list.map((c) => [c.id, shown])) }))

function hideEmptyColumns(table: Table, onNotify: (text: string) => void) {
  const empty = emptyShownColumns(table)
  if (!empty.length) return
  setShown(table, empty, false)
  onNotify(empty.length === 1 ? `“${nameOf(empty[0])}” hidden: it has no values` : `${empty.length} empty columns hidden`)
}

/**
 * The Columns side panel's content, like the AG Grid columns tool panel and the MUI X columns panel:
 * a search, then every column in table order. The checkbox shows or hides a column, which stays in
 * its place; "All columns" at the top shows or hides every column the search finds. The handle (on
 * hover or focus) drags a column to a new place, or moves it one place with the up and down arrows.
 * Pinned columns reorder among themselves only.
 * From the keyboard, showing and hiding comes first: Tab and the up and down arrows both go from checkbox
 * to checkbox (Home and End to the first and last), and Space ticks. The handle isn't in the way: the left
 * arrow goes to it and the right arrow back. The column menu's "Move left / right" does the same.
 */
export function ColumnsPanel({ table, onNotify }: { table: Table; onNotify: (text: string) => void }) {
  const listRef = useRef<HTMLDivElement>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [drop, setDrop] = useState<Drop | null>(null)
  const [announce, setAnnounce] = useState('')
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const listed = orderedColumns(table).filter((c) => !q || nameOf(c).toLowerCase().includes(q))
  // "All columns" works on the columns listed; Respondent always stays.
  const hideable = listed.filter((c) => c.getCanHide())
  const shownCount = hideable.filter((c) => c.getIsVisible()).length
  const allShown = hideable.length > 0 && shownCount === hideable.length
  const empty = q ? [] : emptyShownColumns(table)

  // Opened from the keyboard, it starts on its search.
  useEffect(() => {
    if (!openedByPointer()) listRef.current?.querySelector<HTMLElement>('input[type="search"]')?.focus()
  }, [])

  /** The list scrolls just enough to show the row; the browser's own scroll on focus would centre it. */
  const focusRow = (id: string, selector: string) => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-col="${id}"] ${selector}`)
    el?.focus({ preventScroll: true })
    el?.closest('.col-row')?.scrollIntoView({ block: 'nearest' })
  }

  /**
   * Tab and the arrow keys from row to row; Tab past either end leaves the list. A column that can't be
   * hidden is passed over.
   */
  const onListKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const target = e.target as Element
    const id = target.closest<HTMLElement>('.col-row')?.dataset.col
    if (!id || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.shiftKey && e.key !== 'Tab')) return
    const onHandle = target.matches('.col-drag')
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      focusRow(id, e.key === 'ArrowLeft' ? '.col-drag' : CHECKBOX)
      return
    }
    const ids = [ALL, ...hideable.map((c) => c.id)]
    const at = ids.indexOf(id)
    // From the handle, Shift+Tab goes back to its own checkbox.
    const back = onHandle ? at : at - 1
    const to = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: ids.length - 1, Tab: e.shiftKey ? back : at + 1 }[e.key]
    if (to === undefined || (e.key === 'Tab' && !ids[to])) return
    e.preventDefault()
    if (ids[to]) focusRow(ids[to], CHECKBOX)
  }

  const toggle = (c: OrderColumn) => {
    const show = !c.getIsVisible()
    c.toggleVisibility(show)
    setAnnounce(`${nameOf(c)} ${show ? 'shown' : 'hidden'}`)
  }
  const toggleAll = () => {
    setShown(table, hideable, !allShown)
    setAnnounce(`${hideable.length} columns ${allShown ? 'hidden' : 'shown'}`)
  }

  /** Where a drag at height `y` would drop `column`: before the first shown row of its zone below the pointer's middle, else after the last. */
  const dropAt = (column: OrderColumn, y: number): Drop | null => {
    const zone = sameZone(listed, column)
    if (zone.length < 2) return null
    for (const c of zone) {
      const rect = listRef.current?.querySelector(`[data-col="${c.id}"]`)?.getBoundingClientRect()
      if (rect && y < rect.top + rect.height / 2) return { id: c.id, place: 'before' }
    }
    return { id: zone[zone.length - 1].id, place: 'after' }
  }

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>, column: OrderColumn) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragId(column.id)
    setDrop(null)
  }
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>, column: OrderColumn) => {
    if (dragId !== column.id) return
    const panel = listRef.current?.closest<HTMLElement>('.detail-scroll')
    if (panel) {
      const { top, bottom } = panel.getBoundingClientRect()
      if (e.clientY < top + EDGE) panel.scrollTop -= EDGE_STEP
      else if (e.clientY > bottom - EDGE) panel.scrollTop += EDGE_STEP
    }
    setDrop(dropAt(column, e.clientY))
  }
  const endDrag = (commit: boolean) => {
    if (commit && dragId && drop) moveColumn(table, dragId, drop.id, drop.place)
    setDragId(null)
    setDrop(null)
  }

  const onHandleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, column: OrderColumn) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    const zone = sameZone(listed, column)
    const at = zone.findIndex((c) => c.id === column.id)
    const up = e.key === 'ArrowUp'
    const target = zone[at + (up ? -1 : 1)]
    if (!target) return
    moveColumn(table, column.id, target.id, up ? 'before' : 'after')
    setAnnounce(`${nameOf(column)} moved to position ${at + (up ? 0 : 2)} of ${zone.length}`)
    // The row moves in the list; keep focus on its handle.
    requestAnimationFrame(() => focusRow(column.id, '.col-drag'))
  }

  const hideEmpty = () => {
    hideEmptyColumns(table, onNotify)
    // The button goes away with the empty columns, so focus moves to the search at the panel's top.
    listRef.current?.querySelector<HTMLElement>('input[type="search"]')?.focus()
  }

  const row = (c: OrderColumn) => {
    const isShown = c.getIsVisible()
    const name = nameOf(c)
    const pinned = c.getIsPinned() === 'start'
    const canHide = c.getCanHide()
    return (
      <li
        key={c.id}
        data-col={c.id}
        className={['col-row', !isShown && 'is-hidden', dragId === c.id && 'is-dragged', drop?.id === c.id && `drop-${drop.place}`]
          .filter(Boolean)
          .join(' ')}
      >
        <label className={canHide ? 'col-check' : 'col-check is-fixed'} title={canHide ? undefined : 'Always shown'}>
          <Checkbox checked={isShown} disabled={!canHide} onCheckedChange={() => toggle(c)} />
          {/* One line; the full name shows on hover when cut off */}
          <TruncatedText className="col-name">{name}</TruncatedText>
          {/* Standard values and segments look alike otherwise */}
          {c.columnDef.meta!.kind === 'seg' && <Tag>Segment</Tag>}
          {pinned && c.getCanPin() && (
            <span className="col-pin" title="Pinned column">
              <Icon name="pin" small />
              <span className="sr-only">Pinned</span>
            </span>
          )}
        </label>
        {/* After the checkbox, the main action, for screen readers; it shows before it (see .col-drag) */}
        {!canMoveColumn(c) ? (
          <span className="col-drag col-locked" title="Always the first column">
            <Icon name="lock" small />
          </span>
        ) : !q ? (
          <button
            type="button"
            tabIndex={-1}
            className="icon-btn col-drag"
            aria-label={`Move ${name}`}
            aria-description="Drag, or use the up and down arrow keys, to change where this column sits. The right arrow key goes back."
            title="Drag to reorder"
            onPointerDown={(e) => onPointerDown(e, c)}
            onPointerMove={(e) => onPointerMove(e, c)}
            onPointerUp={() => endDrag(true)}
            onPointerCancel={() => endDrag(false)}
            onKeyDown={(e) => onHandleKeyDown(e, c)}
          >
            <Icon name="dotsSixVertical" />
          </button>
        ) : (
          <span className="col-drag" aria-hidden="true" />
        )}
      </li>
    )
  }

  return (
    <div className="cols-body" ref={listRef}>
      <label className="field field-sm">
        <Icon name="search" />
        <span className="sr-only">Search columns</span>
        <input
          type="search"
          placeholder="Search columns"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowDown' || !hideable.length) return
            e.preventDefault()
            focusRow(ALL, CHECKBOX)
          }}
        />
      </label>
      <span className="sr-only" role="status">{announce}</span>
      {listed.length === 0 && <p className="cols-empty">No columns match “{query.trim()}”.</p>}
      {listed.length > 0 && (
        <div
          className="cols-list-wrap"
          role="group"
          aria-label="Show or hide columns"
          aria-description="Use the left arrow key to go to a column's move handle"
          onKeyDown={onListKeyDown}
        >
          {/* Lines up with the rows' checkboxes, after the handle */}
          <div className="col-row cols-all" data-col={ALL}>
            <span className="col-drag" aria-hidden="true" />
            <label className="col-check">
              <Checkbox
                checked={allShown}
                indeterminate={shownCount > 0}
                disabled={hideable.length === 0}
                onCheckedChange={toggleAll}
              />
              <span className="col-name">{q ? 'All results' : 'All columns'}</span>
              {/* How many of the listed columns are shown, e.g. "17 of 18" */}
              <span className="cols-count">
                {listed.filter((c) => c.getIsVisible()).length} of {listed.length}
              </span>
            </label>
          </div>
          <ul className={dragId ? 'col-list is-dragging' : 'col-list'} aria-label="Columns">
            {listed.map((c) => row(c))}
          </ul>
        </div>
      )}
      {/* The drawer's footer (see .cols-tip): a side note, not the panel's main task */}
      {empty.length > 0 && (
        <div className="cols-tip">
          <p className="cols-tip-text">{empty.length === 1 ? '1 column has no values' : `${empty.length} columns have no values`}</p>
          <button type="button" className="btn btn-sm btn-outline" onClick={hideEmpty}>
            {empty.length === 1 ? 'Hide' : 'Hide all'}
          </button>
        </div>
      )}
    </div>
  )
}
