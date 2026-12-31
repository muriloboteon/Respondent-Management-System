import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { SegmentKey } from '@data/respondents'
import { Checkbox } from '../../components/Checkbox'
import { anchorFor, useAnchoredPosition } from '../../components/FloatingMenu'
import { Icon } from '../../components/Icon'
import { focusOnOpen, moveMenuFocus } from '../../components/menuFocus'
import { optionsOf, segmentName, valueLabel } from './shared'

/** When a menu last closed on Escape, so the modal around it doesn't close on the same key. */
let lastMenuEscape = 0
export const menuJustClosed = () => Date.now() - lastMenuEscape < 400

/**
 * A menu layer inside the audience modal (a portal to the page body would sit under the modal and
 * be inert), fixed under its trigger and as wide as it. Escape and an outside press close it; arrows
 * move between items.
 */
export function MenuLayer({ anchorKey, label, className, onClose, children }: {
  anchorKey: string
  label: string
  className?: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  // As wide as the field that opened it
  useAnchoredPosition(ref, anchorKey, 'start', true)

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Element
      if (!ref.current?.contains(t) && !t.closest(`[data-menu-anchor="${anchorKey}"]`)) onClose()
    }
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      lastMenuEscape = Date.now()
      onClose()
      anchorFor(anchorKey)?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [anchorKey, onClose])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Tab') {
      onClose()
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    moveMenuFocus(Array.from(ref.current!.querySelectorAll<HTMLElement>('.menu-item')), e.key === 'ArrowDown' ? 1 : -1)
  }

  const host = document.getElementById('audience-editor') ?? document.body
  return createPortal(
    <div ref={ref} className={['menu cell-menu criteria-menu', className].filter(Boolean).join(' ')} role="menu" aria-label={label} onKeyDown={onKeyDown}>
      {children}
    </div>,
    host,
  )
}

/** Puts focus on the first item (or the search box) when a menu opens; opened with the mouse, no item is highlighted. */
export function useFocusFirst(selector = '.menu-item') {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const menu = ref.current!.parentElement!
    const start = menu.querySelector<HTMLElement>(selector)
    if (start?.matches('input')) start.focus({ preventScroll: true })
    else focusOnOpen(menu, start)
  }, [selector])
  return <span ref={ref} hidden />
}

/** The segments to pick one from, the current one checked; the app's menu instead of a native list. */
export function SegmentMenu({ anchorKey, current, options, onPick, onClose }: {
  anchorKey: string
  current: SegmentKey | null
  options: readonly SegmentKey[]
  onPick: (key: SegmentKey) => void
  onClose: () => void
}) {
  const focus = useFocusFirst(current ? '[aria-checked="true"]' : '.menu-item')
  return (
    <MenuLayer anchorKey={anchorKey} label="Segments" onClose={onClose}>
      {focus}
      {options.map((key) => (
        <button
          key={key}
          type="button"
          role="menuitemradio"
          aria-checked={key === current}
          className="menu-item"
          onClick={() => {
            onClose()
            if (key !== current) onPick(key)
          }}
        >
          <span className="menu-item-label">{segmentName(key)}</span>
          <span className="menu-check">{key === current && <Icon name="check" />}</span>
        </button>
      ))}
    </MenuLayer>
  )
}

/** The segment's values as checkboxes, applied as they're ticked; a search box when there are many. */
export function ValuesMenu({ anchorKey, segment, picked, onToggle, onClose }: {
  anchorKey: string
  segment: SegmentKey
  picked: readonly string[]
  onToggle: (value: string) => void
  onClose: () => void
}) {
  const options = optionsOf(segment)
  const searchable = options.length > 8
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = q ? options.filter((o) => valueLabel(segment, o).toLowerCase().includes(q)) : options
  const focus = useFocusFirst(searchable ? 'input[type="search"]' : '.menu-item')

  return (
    <MenuLayer anchorKey={anchorKey} label={`${segmentName(segment)} values`} className={searchable ? 'cell-menu-search' : undefined} onClose={onClose}>
      {focus}
      {searchable && (
        <label className="field field-sm">
          <Icon name="search" />
          <input type="search" aria-label={`Search ${segmentName(segment)}`} placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      )}
      <div className={searchable ? 'cell-menu-list' : undefined}>
        {shown.length === 0 ? (
          <p className="menu-empty">No value matches “{query}”.</p>
        ) : (
          shown.map((o) => (
            <label key={o} className="menu-item" role="menuitemcheckbox" aria-checked={picked.includes(o)} tabIndex={-1}>
              <Checkbox checked={picked.includes(o)} onCheckedChange={() => onToggle(o)} />
              <span className="menu-item-label">{valueLabel(segment, o)}</span>
            </label>
          ))
        )}
      </div>
    </MenuLayer>
  )
}
