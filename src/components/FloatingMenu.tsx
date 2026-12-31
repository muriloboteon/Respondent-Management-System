import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { useDismiss } from '../hooks/useDismiss'
import { GRID_CELL } from './gridCells'
import { Icon, type IconName } from './Icon'
import { focusOnOpen, moveMenuFocus } from './menuFocus'

export interface MenuItem {
  label: string
  /** Second line under the label, in smaller muted text. */
  description?: string
  icon?: IconName
  /** Icon at the item's right edge, e.g. an arrow for items that lead to another page. */
  trailingIcon?: IconName
  danger?: boolean
  disabled?: boolean
  separatorBefore?: boolean
  /** Group label shown above this item (after the separator, if any). */
  heading?: string
  /** Marks the current choice with a check at the right edge (e.g. the interview already assigned). */
  checked?: boolean
  /** Opens a second level beside the menu instead of selecting (hover, click or ArrowRight). */
  submenu?: MenuItem[]
  /** Accessible name of the submenu; defaults to the item's label. */
  submenuLabel?: string
  /** Shown in the submenu when it has no items. */
  submenuEmpty?: string
  onSelect?: () => void
}

export function anchorFor(key: string) {
  return document.querySelector<HTMLElement>(`[data-menu-anchor="${key}"]`)
}

/**
 * Keeps a fixed-position layer under (or, when there is no room, above) the element
 * marked `data-menu-anchor={anchorKey}`, following scrolls, resizes and changes to its own size.
 * `matchWidth` gives it the anchor's width; 'atLeast' lets it grow past that to fit its content.
 */
export function useAnchoredPosition(
  ref: RefObject<HTMLElement | null>,
  anchorKey: string,
  align: 'start' | 'end',
  matchWidth: boolean | 'atLeast' = false,
) {
  useLayoutEffect(() => {
    const layer = ref.current
    if (!layer) return
    const place = () => {
      const anchor = anchorFor(anchorKey)
      if (!anchor) return
      const a = anchor.getBoundingClientRect()
      // The layer's CSS min-width still applies, so narrow anchors don't squeeze it.
      if (matchWidth === 'atLeast') {
        layer.style.width = 'max-content'
        layer.style.minWidth = `${a.width}px`
      } else if (matchWidth) layer.style.width = `${a.width}px`
      const vw = document.documentElement.clientWidth
      const vh = window.innerHeight
      let left = align === 'end' ? a.right - layer.offsetWidth : a.left
      left = Math.max(8, Math.min(left, vw - layer.offsetWidth - 8))
      let top = a.bottom + 4
      if (top + layer.offsetHeight > vh - 8 && a.top - layer.offsetHeight - 4 > 8) top = a.top - layer.offsetHeight - 4
      layer.style.left = `${left}px`
      layer.style.top = `${Math.max(8, top)}px`
    }
    place()
    // Also when the layer's own size changes, e.g. a hint whose message appears
    const observer = new ResizeObserver(place)
    observer.observe(layer)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [ref, anchorKey, align, matchWidth])
}

/**
 * A menu rendered in a fixed layer and positioned under its trigger, so the
 * table's horizontal scroll container never clips it.
 */
export function FloatingMenu({
  anchorKey,
  label,
  align,
  width,
  items,
  onClose,
}: {
  anchorKey: string
  label: string
  align: 'start' | 'end'
  /** Omit to fit the widest item on one line (still capped to the viewport). */
  width?: number
  items: MenuItem[]
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  /** Label of the item whose submenu is open. */
  const [openSub, setOpenSub] = useState<string | null>(null)
  /** The submenu takes focus when opened from the keyboard or a click, not on hover. */
  const [subFocus, setSubFocus] = useState(false)

  /** What had the focus when the menu opened. */
  const [opener] = useState(() => document.activeElement as HTMLElement | null)

  const close = (restoreFocus: boolean) => {
    onClose()
    if (!restoreFocus) return
    const anchor = anchorFor(anchorKey)
    // Opened from the table cell its button is in: the focus goes back to the cell, not to the button.
    if (opener?.matches(GRID_CELL) && opener.contains(anchor)) opener.focus({ preventScroll: true })
    else anchor?.focus()
  }

  const subTrigger = (label: string) =>
    Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[data-sub]') ?? []).find((el) => el.dataset.sub === label)

  /** Closes the open submenu and puts focus back on the item that opened it. */
  const closeSub = () => {
    const trigger = openSub ? subTrigger(openSub) : undefined
    setOpenSub(null)
    trigger?.focus({ preventScroll: true })
  }

  // Escape closes the submenu first, then the menu.
  useDismiss(true, `.menu, [data-menu-anchor="${anchorKey}"]`, (reason) => {
    if (reason === 'escape' && openSub) closeSub()
    else close(reason === 'escape')
  })

  useAnchoredPosition(ref, anchorKey, align)
  useLayoutEffect(() => {
    focusOnOpen(ref.current!, ref.current!.querySelector<HTMLElement>('.menu-item:not(:disabled)'))
  }, [anchorKey])

  const openSubmenu = (label: string, focus: boolean) => {
    setOpenSub(label)
    setSubFocus(focus)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Tab leaves the menu: it closes, submenu included, and the focus goes back to where it opened from.
    if (e.key === 'Tab') {
      e.preventDefault()
      close(true)
      return
    }
    const current = document.activeElement as HTMLButtonElement
    if (e.key === 'ArrowRight' && current.dataset.sub) {
      e.preventDefault()
      openSubmenu(current.dataset.sub, true)
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    setOpenSub(null)
    moveFocus(ref.current!, e.key === 'ArrowDown' ? 1 : -1)
  }

  const nodes: ReactNode[] = []
  items.forEach((item, i) => {
    if (item.separatorBefore) nodes.push(<div key={`sep-${i}`} className="menu-sep" role="separator" />)
    if (item.heading) nodes.push(<div key={`head-${i}`} className="menu-heading" role="presentation">{item.heading}</div>)
    const sub = item.submenu
    nodes.push(
      <button
        key={item.label}
        type="button"
        role="menuitem"
        className={['menu-item', item.danger && 'danger', item.description && 'has-desc', sub && openSub === item.label && 'is-open']
          .filter(Boolean)
          .join(' ')}
        disabled={item.disabled}
        aria-haspopup={sub ? 'menu' : undefined}
        aria-expanded={sub ? openSub === item.label : undefined}
        data-sub={sub ? item.label : undefined}
        onMouseEnter={() => (sub ? openSubmenu(item.label, false) : setOpenSub(null))}
        onClick={() => {
          if (sub) return openSubmenu(item.label, true)
          item.onSelect?.()
          close(true)
        }}
      >
        <ItemContent item={sub ? { ...item, trailingIcon: 'caretRight' } : item} />
      </button>,
    )
  })

  const subItem = openSub ? items.find((item) => item.label === openSub && item.submenu) : undefined

  return (
    <>
      <div ref={ref} className="menu" role="menu" aria-label={label} style={{ width: width ?? 'max-content' }} onKeyDown={onKeyDown}>
        {nodes}
      </div>
      {subItem && (
        <Submenu
          key={subItem.label}
          parent={ref}
          item={subItem}
          focus={subFocus}
          onBack={closeSub}
          onLeave={() => close(true)}
          onPick={(picked) => {
            picked.onSelect?.()
            close(true)
          }}
        />
      )}
    </>
  )
}

/** Moves focus to the next (1) or previous (-1) enabled item of a menu, wrapping around. */
function moveFocus(menu: HTMLElement, step: 1 | -1) {
  moveMenuFocus(Array.from(menu.querySelectorAll<HTMLElement>('.menu-item:not(:disabled)')), step)
}

function ItemContent({ item }: { item: MenuItem }) {
  return (
    <>
      {item.icon && <Icon name={item.icon} />}
      {item.description ? (
        <span className="menu-item-text">
          {item.label}
          <span className="menu-item-desc">{item.description}</span>
        </span>
      ) : (
        item.label
      )}
      {item.checked && (
        <span className="menu-check" aria-hidden="true">
          <Icon name="check" />
        </span>
      )}
      {item.trailingIcon && (
        <span className="menu-item-trail">
          <Icon name={item.trailingIcon} />
        </span>
      )}
    </>
  )
}

/**
 * The second level of a menu: beside the parent menu, its top lined up with the item that opened it
 * (on the left when there is no room on the right), following scrolls and resizes.
 */
function Submenu({
  parent,
  item,
  focus,
  onBack,
  onLeave,
  onPick,
}: {
  parent: RefObject<HTMLDivElement | null>
  item: MenuItem
  focus: boolean
  onBack: () => void
  /** Tab: closes the whole menu. */
  onLeave: () => void
  onPick: (item: MenuItem) => void
}) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const layer = ref.current
    if (!layer) return
    const place = () => {
      const menu = parent.current?.getBoundingClientRect()
      const trigger = Array.from(parent.current?.querySelectorAll<HTMLElement>('[data-sub]') ?? []).find((el) => el.dataset.sub === item.label)
      const row = trigger?.getBoundingClientRect()
      if (!menu || !row) return
      const vw = document.documentElement.clientWidth
      const vh = window.innerHeight
      let left = menu.right + 4
      if (left + layer.offsetWidth > vw - 8) left = Math.max(8, menu.left - layer.offsetWidth - 4)
      // Lined up so its first item sits level with the item that opened it (the menus' padding apart).
      let top = row.top - 5
      top = Math.max(8, Math.min(top, vh - layer.offsetHeight - 8))
      layer.style.left = `${left}px`
      layer.style.top = `${top}px`
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(layer)
    if (parent.current) observer.observe(parent.current)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [parent, item.label])

  useLayoutEffect(() => {
    if (focus) focusOnOpen(ref.current!, ref.current!.querySelector<HTMLElement>('.menu-item:not(:disabled)'))
  }, [focus])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      onBack()
    } else if (e.key === 'Tab') {
      e.preventDefault()
      onLeave()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      moveFocus(ref.current!, e.key === 'ArrowDown' ? 1 : -1)
    }
  }

  const items = item.submenu ?? []
  return (
    <div ref={ref} className="menu menu-sub" role="menu" aria-label={item.submenuLabel ?? item.label} onKeyDown={onKeyDown}>
      {items.length === 0 && item.submenuEmpty && <p className="menu-empty">{item.submenuEmpty}</p>}
      {items.map((sub) => (
        <button
          key={sub.label}
          type="button"
          role={sub.checked === undefined ? 'menuitem' : 'menuitemradio'}
          aria-checked={sub.checked === undefined ? undefined : sub.checked}
          className={['menu-item', sub.description && 'has-desc'].filter(Boolean).join(' ')}
          disabled={sub.disabled}
          onClick={() => onPick(sub)}
        >
          <ItemContent item={sub} />
        </button>
      ))}
    </div>
  )
}
