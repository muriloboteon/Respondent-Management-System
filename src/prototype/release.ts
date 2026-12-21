import { useSyncExternalStore } from 'react'

/**
 * Product releases the prototype can show: V1 leaves out what ships later. Picked in the Prototype
 * states drawer and kept in the URL (?release=v2), so a link opens the page as that release.
 * V1 is the default.
 */
export type Release = 1 | 2

export const RELEASES: Array<{ id: Release; label: string }> = [
  { id: 1, label: 'V1' },
  { id: 2, label: 'V2' },
]

/**
 * The release each feature first ships in. A feature not listed here is in every release.
 * The code of a later feature stays; V1 only takes away what opens it.
 */
export const RELEASE_OF = {
  /** The Respondent details drawer: the name in the Respondent cell and "Open details" in the row menu. */
  respondentDetails: 2,
  /** The floating bar of actions for the picked rows, and the row checkboxes that pick them. */
  bulkActions: 2,
  /** Saved views: the Views button and the "Empty saved view" prototype state. */
  savedViews: 2,
  /** "AI interview" among the Assign actions of the row menu. */
  aiInterview: 2,
  /** The Segment actions of the row menu (Add to segment, Remove from segment). */
  segmentActions: 2,
  /** "Export to CSV" in the row menu. */
  exportCsv: 2,
} as const satisfies Record<string, Release>

export type ReleaseFeature = keyof typeof RELEASE_OF

const PARAM = 'release'
const DEFAULT: Release = 1

function readUrl(): Release {
  const value = new URLSearchParams(window.location.search).get(PARAM)
  return RELEASES.find((r) => r.label.toLowerCase() === value?.toLowerCase())?.id ?? DEFAULT
}

let current: Release = readUrl()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Shows the page as a release; the default one takes the param out of the URL. */
export function setRelease(release: Release) {
  const url = new URL(window.location.href)
  if (release === DEFAULT) url.searchParams.delete(PARAM)
  else url.searchParams.set(PARAM, RELEASES.find((r) => r.id === release)!.label.toLowerCase())
  window.history.replaceState(window.history.state, '', url)
  current = release
  listeners.forEach((l) => l())
}

export function useRelease(): Release {
  return useSyncExternalStore(subscribe, () => current)
}

/** Whether a feature is in the release on view. */
export const inRelease = (feature: ReleaseFeature, release: Release) => release >= RELEASE_OF[feature]

export function useInRelease(feature: ReleaseFeature): boolean {
  return inRelease(feature, useRelease())
}
