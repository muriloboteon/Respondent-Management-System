import { useSyncExternalStore } from 'react'

/**
 * Prototype states: edge cases a page can be switched into from the control at the bottom of the
 * project sidebar, to review them without changing real data. The picked state is kept in the URL
 * (?state=…), so a link opens the page in that state.
 */

export type ScenarioId = 'default' | 'empty-project' | 'no-results' | 'empty-view' | 'loading' | 'loading-then'

export interface ScenarioCategory {
  id: string
  label: string
  /** `description`: a short second line in the menu. */
  states: Array<{ id: ScenarioId; label: string; description?: string }>
}

export const SCENARIO_CATEGORIES: ScenarioCategory[] = [
  {
    id: 'respondents',
    label: 'One view of every respondent',
    states: [
      { id: 'default', label: 'Default', description: 'The sample respondents' },
      { id: 'empty-project', label: 'Empty project', description: 'First visit, no respondents yet' },
      { id: 'no-results', label: 'No search/filter results', description: 'A search that matches no one' },
      { id: 'empty-view', label: 'Empty view', description: 'A saved view that matches no one' },
      { id: 'loading', label: 'Loading', description: 'Skeleton rows that stay' },
      { id: 'loading-then', label: 'Loading, then loaded', description: 'Rows come in after 2.5 s; pick again to replay' },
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
