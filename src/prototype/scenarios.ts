import { useSyncExternalStore } from 'react'
import type { ReleaseFeature } from './release'

/**
 * Prototype states: edge cases a page can be switched into from the control at the bottom of the
 * project sidebar, to review them without changing real data. The picked state is kept in the URL
 * (?state=…), so a link opens the page in that state.
 */

export type ScenarioId = 'default' | 'no-segments' | 'view-only' | 'empty-project' | 'empty-no-segments' | 'no-results' | 'empty-view' | 'loading' | 'loading-then'

export interface ScenarioCategory {
  id: string
  label: string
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
      { id: 'empty-view', label: 'Empty saved view', description: 'A saved view whose filters match no one', feature: 'savedViews' },
      { id: 'view-only', label: 'View only', description: 'Can see respondents but not change them' },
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
