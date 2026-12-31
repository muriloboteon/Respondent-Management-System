/** The last thing used was the mouse or touch, not the keyboard. */
let byPointer = false
document.addEventListener('pointerdown', () => { byPointer = true }, true)
document.addEventListener('keydown', () => { byPointer = false }, true)

/** What just opened was opened with the mouse: the focus stays where it is. */
export const openedByPointer = () => byPointer

/**
 * Focus for a menu that just opened, as the DS DropdownMenu does: opened from the keyboard it starts
 * on `item`; opened with the mouse no item is highlighted yet, so the menu itself takes the focus.
 */
export function focusOnOpen(menu: HTMLElement, item: HTMLElement | null | undefined) {
  if (byPointer) {
    menu.tabIndex = -1
    menu.focus({ preventScroll: true })
  } else item?.focus({ preventScroll: true })
}

/**
 * Moves focus to the next (1) or previous (-1) of a menu's items, wrapping around. With none focused
 * yet, it starts on the current choice, else on the first (↓) or the last (↑) item.
 */
export function moveMenuFocus(items: HTMLElement[], step: 1 | -1) {
  const i = items.indexOf(document.activeElement as HTMLElement)
  const next =
    i === -1
      ? (items.find((el) => el.matches('[role="menuitemradio"][aria-checked="true"]')) ?? items[step === 1 ? 0 : items.length - 1])
      : items[(i + step + items.length) % items.length]
  if (next) focusMenuItem(next)
}

/** A long list scrolls just enough to show the item; the browser's own scroll on focus would centre it. */
export function focusMenuItem(item: HTMLElement) {
  item.focus({ preventScroll: true })
  ;(item.closest('.menu-item') ?? item).scrollIntoView({ block: 'nearest' })
}
