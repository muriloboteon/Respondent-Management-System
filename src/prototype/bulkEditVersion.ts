import { useSyncExternalStore } from 'react'

/**
 * Prototype-only: ways to set a column's value on several respondents at once, to compare. Picked in the
 * Prototype states drawer and kept in the URL (?bulkedit=cells), so each one has its own link. Only in the
 * releases with bulk actions. Edit in the bar (`rows`) is the one chosen; the others stay to show the
 * alternatives. `off` leaves each cell to be edited on its own.
 */
export type BulkEditVersion = 'off' | 'rows' | 'cells' | 'mixed'

export const BULK_EDIT_VERSIONS: Array<{ id: BulkEditVersion; label: string; description: string }> = [
  { id: 'rows', label: '1. Edit in the bar (default)', description: 'Pick rows, click Edit, then choose a column and a value' },
  { id: 'cells', label: '2. Cell selection', description: 'Drag over cells, then edit, paste, delete or drag the corner' },
  { id: 'mixed', label: '3. One cell updates all', description: 'Pick rows, then edit a cell in one of them' },
  { id: 'off', label: 'None', description: 'Each cell is edited on its own' },
]

const PARAM = 'bulkedit'
const DEFAULT: BulkEditVersion = 'rows'

function readUrl(): BulkEditVersion {
  const value = new URLSearchParams(window.location.search).get(PARAM)
  return BULK_EDIT_VERSIONS.find((v) => v.id === value)?.id ?? DEFAULT
}

let current: BulkEditVersion = readUrl()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Shows a way to edit in bulk; the default one takes the param out of the URL. */
export function setBulkEditVersion(version: BulkEditVersion) {
  const url = new URL(window.location.href)
  if (version === DEFAULT) url.searchParams.delete(PARAM)
  else url.searchParams.set(PARAM, version)
  window.history.replaceState(window.history.state, '', url)
  current = version
  listeners.forEach((l) => l())
}

export function useBulkEditVersion(): BulkEditVersion {
  return useSyncExternalStore(subscribe, () => current)
}
