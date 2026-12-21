import { useSyncExternalStore } from 'react'

/**
 * How the table looks, to compare two takes: the prototype's own (its 24px checkbox, one accent
 * fill for hover and selection, a primary bar on selected rows) or the design system's (the DS
 * Checkbox and the DS TableRow colours). Picked in the Prototype states drawer and kept in the URL
 * (?style=ds). The checkboxes follow it everywhere, not only in the table.
 */
export type TableStyle = 'prototype' | 'ds'

export const TABLE_STYLES: Array<{ id: TableStyle; label: string }> = [
  { id: 'prototype', label: 'Prototype' },
  { id: 'ds', label: 'Design system' },
]

const PARAM = 'style'
const DEFAULT: TableStyle = 'prototype'

function readUrl(): TableStyle {
  const value = new URLSearchParams(window.location.search).get(PARAM)
  return TABLE_STYLES.find((s) => s.id === value)?.id ?? DEFAULT
}

let current: TableStyle = readUrl()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Shows the page in a style; the default one takes the param out of the URL. */
export function setTableStyle(style: TableStyle) {
  const url = new URL(window.location.href)
  if (style === DEFAULT) url.searchParams.delete(PARAM)
  else url.searchParams.set(PARAM, style)
  window.history.replaceState(window.history.state, '', url)
  current = style
  listeners.forEach((l) => l())
}

export function useTableStyle(): TableStyle {
  return useSyncExternalStore(subscribe, () => current)
}
