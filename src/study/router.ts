import { useSyncExternalStore } from 'react'

/**
 * A small hash router: no dependency, Back and Forward work, and a link can be shared.
 * No hash (or an unknown one) is the Respondents page.
 */
export type Route =
  | { name: 'respondents' }
  /** The project overview; `audience` opens a project audience's editor: its id, or 'new' for a blank one. */
  | { name: 'overview'; audience?: string }
  /** Draft the project's audiences from a brief, started on the overview (Nov 18 call with the PM). */
  | { name: 'overview-audiences-ai' }

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean)
  const [first, second, third] = parts
  if (first === 'overview' && second === 'audiences' && third === 'ai') return { name: 'overview-audiences-ai' }
  if (first === 'overview' && second === 'audiences' && third) return { name: 'overview', audience: decodeURIComponent(third) }
  if (first === 'overview') return { name: 'overview' }
  return { name: 'respondents' }
}

export function routeHash(route: Route): string {
  switch (route.name) {
    case 'respondents': return '#/respondents'
    case 'overview': return route.audience ? `#/overview/audiences/${encodeURIComponent(route.audience)}` : '#/overview'
    case 'overview-audiences-ai': return '#/overview/audiences/ai'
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
  if (section === 'Fielding' && item === 'Respondents') return { name: 'respondents' }
  return null
}

export function navigateFromSidebar(section: string, item?: string) {
  const route = sidebarRoute(section, item)
  if (route) navigate(route)
}
