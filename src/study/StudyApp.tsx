import { useEffect, useRef } from 'react'
import { OrgRail } from '../components/OrgRail'
import { ProjectSidebar, ProjectSidebarToggle } from '../components/ProjectSidebar'
import { BriefAudiencesPage } from '../audience/BriefAudiencesPage'
import { useStoredState } from '../hooks/useStoredState'
import { OverviewPage } from './pages/OverviewPage'
import { navigateFromSidebar, routeHash, type Route } from './router'

const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean'

export type StudyRoute = Exclude<Route, { name: 'respondents' }>

/**
 * The Overview pages, in the same shell as the Respondents page: org rail, project sidebar
 * (same remembered open/closed state) and the page beside them.
 */
export function StudyApp({ route }: { route: StudyRoute }) {
  const [projectNavOpen, setProjectNavOpen] = useStoredState('respondent-hub:drawer-2:project-nav-open', true, isBoolean)
  const navToggle = <ProjectSidebarToggle open={projectNavOpen} onToggle={() => setProjectNavOpen(!projectNavOpen)} />
  // Opening an audience's editor on the overview keeps the page: no scroll, focus stays in the editor.
  useFocusTitleOnRouteChange(route.name === 'overview' ? routeHash({ name: 'overview' }) : routeHash(route))

  const page =
    route.name === 'overview' ? <OverviewPage navToggle={navToggle} audience={route.audience} /> : <BriefAudiencesPage navToggle={navToggle} />

  return (
    <div className={projectNavOpen ? 'is-project-nav-open' : undefined}>
      <OrgRail />
      <ProjectSidebar
        hidden={!projectNavOpen}
        current={{ section: 'Overview' }}
        onNavigate={navigateFromSidebar}
      />
      <main className="page study-page">{page}</main>
    </div>
  )
}

/**
 * A new page replaces the old one without a page load, so move to its top and put focus on its
 * title (screen readers announce the new page). Not on the first render: the browser handles that.
 */
function useFocusTitleOnRouteChange(key: string) {
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    window.scrollTo(0, 0)
    document.getElementById('page-title')?.focus({ preventScroll: true })
  }, [key])
}
