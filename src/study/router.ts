import { useSyncExternalStore } from 'react'

/**
 * A small hash router: no dependency, Back and Forward work, and a link can be shared.
 * No hash (or an unknown one) is the Respondents page.
 */
export type Route =
  | { name: 'respondents' }
  /** The project overview. */
  | { name: 'overview' }
  /** The project's audiences; `audience` opens an audience's editor: its id, or 'new' for a blank one. */
  | { name: 'audiences'; audience?: string }
  /** The full-page audience editor (second version, to compare with the modal): an audience's id, or 'new'. */
  | { name: 'audience-page'; audience: string }
  /** The project's screeners. */
  | { name: 'screeners' }
  /** Interviews scheduled with the project's respondents (Fielding). */
  | { name: 'interviews' }
  /** A new study in the study builder (full screen, outside the project shell). */
  | { name: 'study-new' }
  /** A respondent's signed consent form, on a page of its own (opened in a new browser tab). */
  | { name: 'consent'; respondent: string; form: string }

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean)
  const [first, second, third] = parts
  if (first === 'overview') return { name: 'overview' }
  if (first === 'screeners') return { name: 'screeners' }
  if (first === 'interviews') return { name: 'interviews' }
  if (first === 'studies' && second === 'new') return { name: 'study-new' }
  if (first === 'consent' && second && third) return { name: 'consent', respondent: decodeURIComponent(second), form: decodeURIComponent(third) }
  if (first === 'audiences' && second === 'page') return { name: 'audience-page', audience: third ? decodeURIComponent(third) : 'new' }
  if (first === 'audiences') return second ? { name: 'audiences', audience: decodeURIComponent(second) } : { name: 'audiences' }
  return { name: 'respondents' }
}

export function routeHash(route: Route): string {
  switch (route.name) {
    case 'respondents': return '#/respondents'
    case 'overview': return '#/overview'
    case 'audiences': return route.audience ? `#/audiences/${encodeURIComponent(route.audience)}` : '#/audiences'
    case 'audience-page': return `#/audiences/page/${encodeURIComponent(route.audience)}`
    case 'screeners': return '#/screeners'
    case 'interviews': return '#/interviews'
    case 'study-new': return '#/studies/new'
    case 'consent': return `#/consent/${encodeURIComponent(route.respondent)}/${encodeURIComponent(route.form)}`
  }
}

export function navigate(route: Route) {
  const hash = routeHash(route)
  if (location.hash !== hash) location.hash = hash
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** The current route; re-renders when the hash changes. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash)
  return parseHash(hash)
}

/** Where a project sidebar item leads; null for items with no page yet. */
export function sidebarRoute(section: string, item?: string): Route | null {
  if (section === 'Overview') return { name: 'overview' }
  if (section === 'Audience Profiles') return { name: 'audiences' }
  if (section === 'Screener') return { name: 'screeners' }
  if (section === 'Fielding' && item === 'Respondents') return { name: 'respondents' }
  if (section === 'Fielding' && item === 'Upcoming Interviews') return { name: 'interviews' }
  return null
}

export function navigateFromSidebar(section: string, item?: string) {
  const route = sidebarRoute(section, item)
  if (route) navigate(route)
}
