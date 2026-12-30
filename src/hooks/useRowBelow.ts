import { useEffect, useLayoutEffect, useRef } from 'react'

/** Rounding between what the parts measure and what the line draws. */
const SLACK = 1

/**
 * Keeps a group of items beside the controls while they all fit there on one line, and marks it with
 * `data-below` when they don't, so the CSS can give it a full row under them. `before` and `after`
 * are the controls on each side of it; when these are not on one line themselves (narrow windows),
 * the group goes below too.
 */
export function useRowBelow() {
  const band = useRef<HTMLDivElement>(null)
  const before = useRef<HTMLButtonElement>(null)
  const group = useRef<HTMLDivElement>(null)
  const after = useRef<HTMLDivElement>(null)

  const place = useRef(() => {
    const g = group.current
    if (!band.current || !before.current || !g || !after.current) return
    // Always measured from below, where the items have their full width and the controls their final
    // place, so the answer never depends on where the group is now.
    g.toggleAttribute('data-below', true)
    const b = before.current.getBoundingClientRect()
    const a = after.current.getBoundingClientRect()
    const gap = parseFloat(getComputedStyle(band.current).columnGap) || 0
    const itemGap = parseFloat(getComputedStyle(g).columnGap) || 0
    const items = [...g.children]
    const needed = items.reduce((sum, el) => sum + el.getBoundingClientRect().width, itemGap * (items.length - 1))
    const room = a.left - b.right - gap * 2
    const oneLine = Math.abs(a.top - b.top) < b.height / 2
    g.toggleAttribute('data-below', !oneLine || needed > room - SLACK)
  }).current

  // The items change with the page's own renders; the room, with the window and the side panels.
  useLayoutEffect(place)
  useEffect(() => {
    if (!band.current) return
    const observer = new ResizeObserver(place)
    observer.observe(band.current)
    // The text gets its final width once the fonts are in
    let mounted = true
    document.fonts.ready.then(() => mounted && place())
    return () => {
      mounted = false
      observer.disconnect()
    }
  }, [place])

  return { band, before, group, after }
}
