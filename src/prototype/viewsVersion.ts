import { useSyncExternalStore } from 'react'

/**
 * Prototype-only: takes on saved views, to compare. They share the views themselves, the form and the
 * rules (every view is the team's, nothing is saved on its own); what changes is where the views are
 * picked and where unsaved changes are saved. Picked in the Prototype states drawer and kept in the
 * URL (?views=posthog), so each one has its own link. Twenty's is the one chosen, and V1 has its toolbar
 * without the views; the others stay to show the alternatives.
 */
export type ViewsVersion = 'twenty' | 'clickup' | 'posthog' | 'first'

export const VIEWS_VERSIONS: Array<{ id: ViewsVersion; label: string }> = [
  { id: 'twenty', label: 'Twenty (default): filters on a row below' },
  { id: 'clickup', label: 'ClickUp: tabs' },
  { id: 'posthog', label: 'PostHog: list beside the search' },
  { id: 'first', label: 'First version: Save beside Columns' },
]

const PARAM = 'views'
const DEFAULT: ViewsVersion = 'twenty'

function readUrl(): ViewsVersion {
  const value = new URLSearchParams(window.location.search).get(PARAM)
  return VIEWS_VERSIONS.find((v) => v.id === value)?.id ?? DEFAULT
}

let current: ViewsVersion = readUrl()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Shows a version of the views; the default one takes the param out of the URL. */
export function setViewsVersion(version: ViewsVersion) {
  const url = new URL(window.location.href)
  if (version === DEFAULT) url.searchParams.delete(PARAM)
  else url.searchParams.set(PARAM, version)
  window.history.replaceState(window.history.state, '', url)
  current = version
  listeners.forEach((l) => l())
}

export function useViewsVersion(): ViewsVersion {
  return useSyncExternalStore(subscribe, () => current)
}
