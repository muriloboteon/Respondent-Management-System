import type { KeyboardEvent } from 'react'

/**
 * `onKeyDown` of a side panel: Escape pressed inside it closes it. Pressed elsewhere it doesn't, so
 * cancelling an edit in the table leaves the panel open. A search with text is cleared first.
 */
export const closeOnEscape = (onClose: () => void) => (e: KeyboardEvent<HTMLElement>) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return
  const target = e.target as HTMLElement
  // A menu (a portal) or a dialog opened from the panel closes on its own.
  if (!e.currentTarget.contains(target) || target.closest('dialog')) return
  // The browser clears a search field on Escape
  if (target instanceof HTMLInputElement && target.type === 'search' && target.value) return
  e.preventDefault()
  onClose()
}
