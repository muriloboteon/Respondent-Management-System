import type { KeyboardEvent } from 'react'

const STOPS = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]'

/**
 * `onKeyDown` of a popover with fields: Tab goes round its controls instead of leaving it open behind
 * (after the last one comes the first, and Shift+Tab the other way). Escape is what closes it.
 */
export function keepTabInside(e: KeyboardEvent<HTMLElement>) {
  const popover = e.currentTarget
  // A menu it opened (a portal) handles its own Tab.
  if (e.key !== 'Tab' || e.defaultPrevented || !popover.contains(e.target as Node)) return
  const stops = Array.from(popover.querySelectorAll<HTMLElement>(STOPS)).filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0)
  const first = stops[0]
  const last = stops[stops.length - 1]
  const at = document.activeElement
  // Between the two ends the browser moves the focus; the popover itself can hold it before its first control.
  const leaving = !first || (e.shiftKey ? at === first || at === popover : at === last)
  if (!leaving) return
  e.preventDefault()
  ;(e.shiftKey ? last : first)?.focus()
}
