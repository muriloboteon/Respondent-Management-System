import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { BULK_EDIT_ANCHOR } from './BulkEditPopover'
import { FloatingMenu, type MenuItem } from './FloatingMenu'
import { Icon } from './Icon'

/** Below this table width Export and Remove drop their labels. */
const COMPACT_BELOW = 760
/** Space between the bar and the table's status bar (or the window's bottom edge). */
const GAP = 12

/**
 * Bulk actions as a floating bar (as in Linear): while rows are picked it floats at the bottom,
 * centred on the table (not the window, so a docked side panel never covers it), just above the
 * table's status bar. The toolbar above the table stays as it is. Assign opens its
 * menu upward; Remove asks to confirm (the page does). Escape clears the selection when no menu,
 * panel or dialog is open.
 *
 * It slides up from below when rows get picked and back down when the selection clears: it stays
 * mounted while leaving, still showing the last count, and a new pick mid-way turns it around
 * from where it is (CSS transitions, see .bulk-bar in app.css).
 */
export function BulkActions({ count, hidden, readOnly = false, assignItems, editForm, onClear, onRemove }: {
  count: number
  /** How many of them the filters or the search leave out of the table: the actions reach them too, so the bar says it. */
  hidden: number
  /** View only: just Export, nothing that changes the respondents. */
  readOnly?: boolean
  /** The Assign menu (the page builds it: it knows the picked rows). */
  assignItems: MenuItem[]
  /** What the Edit button opens (BulkEditPopover); without it there is no such button (see prototype/bulkEditVersion). */
  editForm?: (onClose: () => void) => ReactNode
  onClear: () => void
  onRemove: () => void
}) {
  const picked = count > 0
  const [mounted, setMounted] = useState(picked)
  /** The counts shown, kept while the bar slides away (instead of dropping to 0). */
  const [shown, setShown] = useState({ count, hidden })
  if (picked && (count !== shown.count || hidden !== shown.hidden)) setShown({ count, hidden })
  if (picked && !mounted) setMounted(true)
  if (!mounted) return null
  return (
    <Bar
      count={shown.count}
      hidden={shown.hidden}
      readOnly={readOnly}
      assignItems={assignItems}
      editForm={editForm}
      open={picked}
      onExited={() => setMounted(false)}
      onClear={onClear}
      onRemove={onRemove}
    />
  )
}

/** How long the exit runs at most, in case its transitionend never comes (e.g. a hidden tab). */
const EXIT_MS = 300

function Bar({ count, hidden, readOnly, assignItems, editForm, open, onExited, onClear, onRemove }: {
  count: number
  hidden: number
  readOnly: boolean
  assignItems: MenuItem[]
  editForm?: (onClose: () => void) => ReactNode
  open: boolean
  onExited: () => void
  onClear: () => void
  onRemove: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [assignOpen, setAssignOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [compact, setCompact] = useState(false)
  /** "open" once it has been painted below, so the entrance transition runs. */
  const [state, setState] = useState<'open' | 'closed'>('closed')

  useEffect(() => {
    if (!open) {
      setState('closed')
      setAssignOpen(false)
      setEditOpen(false)
      const timer = window.setTimeout(onExited, EXIT_MS)
      return () => window.clearTimeout(timer)
    }
    // Two frames: the bar is painted in its "closed" place first, then slides up.
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setState('open'))
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [open])

  // Follows the table card: centred on it, above its status bar (or the window's bottom when
  // the card runs below it), through resizes, the side panel docking and page scrolls.
  useLayoutEffect(() => {
    const bar = ref.current
    const card = bar?.closest<HTMLElement>('.list-card')
    if (!bar || !card) return
    const place = () => {
      const rect = card.getBoundingClientRect()
      const status = card.querySelector('.table-status')?.getBoundingClientRect()
      const floor = Math.min(status ? status.top : rect.bottom, window.innerHeight)
      bar.style.setProperty('--bar-x', `${rect.left + rect.width / 2}px`)
      bar.style.setProperty('--bar-bottom', `${Math.max(GAP, window.innerHeight - floor + GAP)}px`)
      setCompact(rect.width < COMPACT_BELOW)
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(card)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [])

  // The bar leaves with the selection, so focus moves to the select-all checkbox.
  const clear = () => {
    const hadFocus = ref.current?.contains(document.activeElement)
    onClear()
    if (hadFocus) document.querySelector<HTMLElement>('[aria-label="Select all shown respondents"]')?.focus()
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (e.target instanceof Element && e.target.closest('input:not([type="checkbox"]), textarea, select')) return
      if (document.querySelector('dialog[open], .menu, .panel, .bulk-edit-pop')) return
      clear()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  return (
    <div
      ref={ref}
      className="bulk-bar"
      data-state={state}
      role="toolbar"
      aria-label="Actions for selected respondents"
      aria-hidden={!open || undefined}
      // Leaving: out of the tab order and unclickable while it slides away.
      inert={!open || undefined}
      onTransitionEnd={(e) => {
        if (!open && e.target === e.currentTarget && e.propertyName === 'opacity') onExited()
      }}
    >
      <span className="bulk-count">
        <span className="count">{count} selected</span>
        {hidden > 0 && (
          <span className="bulk-hidden" title="Selected, but hidden by the filters or the search">
            · {hidden} not shown
          </span>
        )}
        <button type="button" className="icon-btn bulk-clear" aria-label="Clear selection" title="Clear selection (Esc)" onClick={clear}>
          <Icon name="x" />
        </button>
      </span>
      <span className="bulk-sep" aria-hidden="true" />
      {!readOnly && (
        <button
          type="button"
          className="btn btn-sm bulk-btn"
          aria-haspopup="menu"
          aria-expanded={assignOpen}
          data-menu-anchor="bulk-assign"
          onClick={() => setAssignOpen((cur) => !cur)}
        >
          Assign
          <Icon name="caretUp" />
        </button>
      )}
      {!readOnly && editForm && (
        <button
          type="button"
          className="btn btn-sm bulk-btn"
          aria-haspopup="dialog"
          aria-expanded={editOpen}
          data-menu-anchor={BULK_EDIT_ANCHOR}
          onClick={() => setEditOpen((cur) => !cur)}
        >
          Edit
          <Icon name="caretUp" />
        </button>
      )}
      <button
        type="button"
        className={compact ? 'btn btn-sm bulk-btn btn-icon' : 'btn btn-sm bulk-btn'}
        aria-label={compact ? 'Export to CSV' : undefined}
        title="Export to CSV"
      >
        <Icon name="download" />
        {!compact && 'Export'}
      </button>
      {!readOnly && (
        <>
          <span className="bulk-sep" aria-hidden="true" />
          <button
            type="button"
            className={compact ? 'btn btn-sm bulk-btn bulk-danger btn-icon' : 'btn btn-sm bulk-btn bulk-danger'}
            aria-label={compact ? 'Remove from project' : undefined}
            title="Remove from project"
            onClick={onRemove}
          >
            <Icon name="trash" />
            {!compact && 'Remove'}
          </button>
        </>
      )}

      {/* In a portal: the bar's transform (it centres the bar) would otherwise make the menu's
          fixed position relative to the bar instead of the window, pushing it off screen. */}
      {assignOpen &&
        createPortal(
          <FloatingMenu
            anchorKey="bulk-assign"
            label="Assign selected respondents"
            align="start"
            width={200}
            items={assignItems}
            onClose={() => setAssignOpen(false)}
          />,
          document.body,
        )}
      {editOpen && open && editForm?.(() => setEditOpen(false))}
    </div>
  )
}
