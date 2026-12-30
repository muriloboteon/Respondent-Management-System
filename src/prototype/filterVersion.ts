import { useSyncExternalStore } from 'react'

/**
 * Prototype-only: two takes on the filters, to compare in usability tests. They share the same
 * operators and values; only where a filter is built and edited changes. Picked in the
 * Prototype states drawer and kept in the URL (?filter=popover), so each one has its own link.
 */
export type FilterVersion = 'panel' | 'popover'

export const FILTER_VERSIONS: Array<{ id: FilterVersion; label: string }> = [
  { id: 'panel', label: 'Side panel' },
  { id: 'popover', label: 'Popover on the chips' },
]

const PARAM = 'filter'
const DEFAULT: FilterVersion = 'panel'

function readUrl(): FilterVersion {
  const value = new URLSearchParams(window.location.search).get(PARAM)
  return FILTER_VERSIONS.find((v) => v.id === value)?.id ?? DEFAULT
}

let current: FilterVersion = readUrl()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Shows a version of the filters; the default one takes the param out of the URL. */
export function setFilterVersion(version: FilterVersion) {
  const url = new URL(window.location.href)
  if (version === DEFAULT) url.searchParams.delete(PARAM)
  else url.searchParams.set(PARAM, version)
  window.history.replaceState(window.history.state, '', url)
  current = version
  listeners.forEach((l) => l())
}

export function useFilterVersion(): FilterVersion {
  return useSyncExternalStore(subscribe, () => current)
}
