import { useSyncExternalStore } from 'react'
import type { ReleaseFeature } from './release'

/**
 * Prototype states: edge cases a page can be switched into from the control at the bottom of the
 * project sidebar, to review them without changing real data. The picked state is kept in the URL
 * (?state=…), so a link opens the page in that state.
 */

export type ScenarioId =
  | 'default' | 'no-segments' | 'view-only' | 'empty-project' | 'empty-no-segments' | 'no-results' | 'empty-view' | 'views-many' | 'loading' | 'loading-then'
  // Set up in filterStates.ts
  | 'filters-one' | 'filters-many' | 'filters-long' | 'filters-operators' | 'filters-hidden-column' | 'filters-no-results' | 'filters-long-list'
  // Set up in studiesStates.ts
  | 'studies-empty' | 'studies-not-sent' | 'studies-sent' | 'studies-confirmed' | 'studies-past' | 'studies-full' | 'studies-activities' | 'studies-long' | 'studies-no-access' | 'studies-view-only'

export interface ScenarioCategory {
  id: string
  label: string
  /** The whole category is listed only in the releases that have this feature. */
  feature?: ReleaseFeature
  /** `description`: a short second line in the menu. `feature`: listed only in the releases that have it. */
  states: Array<{ id: ScenarioId; label: string; description?: string; feature?: ReleaseFeature }>
}

export const SCENARIO_CATEGORIES: ScenarioCategory[] = [
  {
    id: 'respondents',
    label: 'One view of every respondent',
    // In the order a user meets them: loading, empty, with data, results, permissions.
    states: [
      { id: 'default', label: 'Default', description: 'Sample respondents, all columns' },
      { id: 'loading', label: 'Loading', description: 'Skeleton rows, never finishes' },
      { id: 'loading-then', label: 'Loading, then loaded', description: 'Rows appear after 2.5 s. Pick again to replay' },
      { id: 'empty-no-segments', label: 'Empty project, no segments', description: 'No respondents, segments or custom columns yet' },
      { id: 'empty-project', label: 'Empty project', description: 'No respondents yet, segments already set up' },
      { id: 'no-segments', label: 'No segments', description: 'Respondents, but no segment or custom columns' },
      { id: 'no-results', label: 'No results', description: 'A search or filter that matches no one' },
      { id: 'view-only', label: 'View only', description: 'Can see respondents but not change them' },
    ],
  },
  {
    // The drawer also picks the version of the filters here (see filterVersion.ts).
    id: 'filters',
    label: 'Filters',
    states: [
      { id: 'filters-one', label: 'One filter', description: 'A single chip above the table' },
      { id: 'filters-many', label: 'Many filters', description: 'Nine chips, wrapping to more than one row' },
      { id: 'filters-long', label: 'Long names and values', description: 'A property and a value that don’t fit, and five values' },
      { id: 'filters-operators', label: 'Different operators', description: 'Is, is not, contains, between dates, is not set' },
      { id: 'filters-hidden-column', label: 'Filter on a hidden column', description: 'Filters by Consent form, with its column hidden' },
      { id: 'filters-no-results', label: 'Filters with no results', description: 'Two filters that together match no one' },
      { id: 'filters-long-list', label: 'Long list open', description: 'Every country, with a search' },
    ],
  },
  {
    // The drawer also picks the version of the views here (see viewsVersion.ts).
    id: 'views',
    label: 'Saved views',
    states: [
      { id: 'views-many', label: 'Many views', description: 'Nine more views, one with a long name. Changes to them last until you leave this state', feature: 'savedViews' },
      { id: 'empty-view', label: 'Empty saved view', description: 'A saved view whose filters match no one', feature: 'savedViews' },
    ],
  },
  {
    // No states: the drawer lists the ways to edit in bulk here (see bulkEditVersion.ts).
    id: 'bulk-edit',
    label: 'Bulk edit',
    feature: 'bulkActions',
    states: [],
  },
  {
    // One respondent's details, open on the Studies tab.
    id: 'studies',
    label: 'Studies tab',
    states: [
      { id: 'studies-empty', label: 'No studies yet', description: 'No interview, tech check or activity', feature: 'respondentDetails' },
      { id: 'studies-not-sent', label: 'Upcoming, invite not sent', description: 'No role yet, tech check not sent', feature: 'respondentDetails' },
      { id: 'studies-sent', label: 'Upcoming, invite sent', description: 'Backup, tech check attempted', feature: 'respondentDetails' },
      { id: 'studies-confirmed', label: 'Upcoming, invite confirmed', description: 'Main, tech check completed', feature: 'respondentDetails' },
      { id: 'studies-past', label: 'Past interviews only', description: 'Two: one with a recording, one without', feature: 'respondentDetails' },
      { id: 'studies-full', label: 'Upcoming, past and activities', description: 'Every group filled in', feature: 'respondentDetails' },
      { id: 'studies-activities', label: 'Every activity status', description: 'Sent, started, half done, redo requested, done', feature: 'respondentDetails' },
      { id: 'studies-long', label: 'Long names', description: 'Interview and activities that take several lines', feature: 'respondentDetails' },
      { id: 'studies-no-access', label: 'No access to results', description: 'Can’t open answers or recordings', feature: 'respondentDetails' },
      { id: 'studies-view-only', label: 'View only', description: 'Can open results, but not edit or remind', feature: 'respondentDetails' },
    ],
  },
]

const PARAM = 'state'
const KNOWN = new Set<string>(SCENARIO_CATEGORIES.flatMap((c) => c.states.map((s) => s.id)))

export function categoryOf(id: ScenarioId) {
  return SCENARIO_CATEGORIES.find((c) => c.states.some((s) => s.id === id)) ?? SCENARIO_CATEGORIES[0]
}

export function scenarioLabel(id: ScenarioId) {
  return categoryOf(id).states.find((s) => s.id === id)?.label ?? id
}

/** `seq` changes on every pick (also of the same state), so a page can replay it. */
export interface ScenarioSnapshot {
  id: ScenarioId
  seq: number
}

function readUrl(): ScenarioId {
  const value = new URLSearchParams(window.location.search).get(PARAM)
  return value && KNOWN.has(value) ? (value as ScenarioId) : 'default'
}

let snapshot: ScenarioSnapshot = { id: readUrl(), seq: 0 }
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Picks a state (or replays the current one); 'default' takes the param out of the URL. */
export function setScenario(id: ScenarioId) {
  const url = new URL(window.location.href)
  if (id === 'default') url.searchParams.delete(PARAM)
  else url.searchParams.set(PARAM, id)
  window.history.replaceState(window.history.state, '', url)
  snapshot = { id, seq: snapshot.seq + 1 }
  listeners.forEach((l) => l())
}

export function useScenario(): ScenarioSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot)
}
