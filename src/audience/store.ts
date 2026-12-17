import { useSyncExternalStore } from 'react'
import { MAX_AUDIENCES, SAMPLE_AUDIENCES, criteriaEntries, isAudienceList, newAudienceId, type AudienceDraft, type ProjectAudience } from './model'

/*
 * The project's audiences, remembered in this browser. One shared store, so the Audiences page, its
 * editor, the grid's Audience column and filter, and the respondent panel all see the same list.
 */
export const PROJECT_AUDIENCES_KEY = 'respondent-hub:drawer-2:project-audiences:v3'

/** Sample audiences built on segments the project no longer has (Income, Zone, Environment), and their replacements. */
const RETIRED_SAMPLES: Record<string, string> = { 'latam-women-mid-income': 'latam-women', 'suburban-25-44': 'price-driven-25-44' }

/**
 * A stored list brought up to date: retired samples give way to their replacements, and criteria on
 * segments the project no longer has are dropped, so the audiences saved in this browser survive.
 */
function upToDate(list: ProjectAudience[]): ProjectAudience[] {
  return list.map((a) => {
    const replacement = SAMPLE_AUDIENCES.find((s) => s.id === RETIRED_SAMPLES[a.id])
    return replacement ?? { ...a, criteria: Object.fromEntries(criteriaEntries(a.criteria)) }
  })
}

let cache: ProjectAudience[] | null = null
const listeners = new Set<() => void>()

function read(): ProjectAudience[] {
  if (cache) return cache
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(PROJECT_AUDIENCES_KEY) ?? 'null')
    cache = isAudienceList(parsed) ? upToDate(parsed) : SAMPLE_AUDIENCES
  } catch {
    cache = SAMPLE_AUDIENCES
  }
  return cache
}

function write(next: ProjectAudience[]) {
  cache = next
  try {
    localStorage.setItem(PROJECT_AUDIENCES_KEY, JSON.stringify(next))
  } catch {
    // Storage can be unavailable; the list then lasts for the session only.
  }
  listeners.forEach((l) => l())
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

/** The project's audiences, for code outside React (table accessors, filter options). */
export const getProjectAudiences = read

/** The project's audiences; re-renders when they change. */
export function useProjectAudiences(): ProjectAudience[] {
  return useSyncExternalStore(subscribe, read)
}

/** Adds what fits under the limit and returns the new ids, in order. */
export function addAudiences(drafts: readonly AudienceDraft[]): string[] {
  const current = read()
  const room = Math.max(0, MAX_AUDIENCES - current.length)
  const added: ProjectAudience[] = []
  for (const d of drafts.slice(0, room)) added.push({ ...d, id: newAudienceId(d.name, [...current, ...added]) })
  write([...current, ...added])
  return added.map((a) => a.id)
}

export function updateAudience(id: string, patch: Partial<AudienceDraft>) {
  write(read().map((a) => (a.id === id ? { ...a, ...patch } : a)))
}

export function deleteAudience(id: string) {
  write(read().filter((a) => a.id !== id))
}

/** Puts the sample audiences back. */
export function resetAudiences() {
  write(SAMPLE_AUDIENCES)
}
