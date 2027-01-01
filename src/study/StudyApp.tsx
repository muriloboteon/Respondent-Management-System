import { useEffect, useRef } from 'react'
import { AudienceEditorPage } from '../audience/AudienceEditorPage'
import { AudiencesPage } from '../audience/AudiencesPage'
import { audienceLabel } from '../audience/model'
import { useProjectAudiences } from '../audience/store'
import { AppHeader } from '../components/AppHeader'
import { OrgRail } from '../components/OrgRail'
import { ProjectSidebar } from '../components/ProjectSidebar'
import { useStoredState } from '../hooks/useStoredState'
import { OverviewPage } from './pages/OverviewPage'
import { ScreenersPage } from './pages/ScreenersPage'
import { StudyBuilderPage } from './pages/StudyBuilderPage'
import { UpcomingInterviewsPage } from './pages/UpcomingInterviewsPage'
import { navigateFromSidebar, type Route } from './router'

const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean'

export type StudyRoute = Exclude<Route, { name: 'respondents' | 'consent' }>

/**
 * The Overview, Audiences, Screener and Upcoming Interviews pages, in the same shell as the Respondents page: org rail, app header,
 * project sidebar (same remembered open/closed state) and the page beside them. The study builder
 * has the whole screen.
 */
export function StudyApp({ route }: { route: StudyRoute }) {
  const [projectNavOpen, setProjectNavOpen] = useStoredState('respondent-hub:drawer-2:project-nav-open', true, isBoolean)
  // Keyed on the page only: opening an audience's editor keeps the page as it is.
  useFocusTitleOnPageChange(route.name)
  const audiences = useProjectAudiences()

  // The study builder is full screen: no org rail, app header or project sidebar
  if (route.name === 'study-new') return <StudyBuilderPage />

  const page =
    route.name === 'overview' ? <OverviewPage />
    : route.name === 'screeners' ? <ScreenersPage />
    : route.name === 'interviews' ? <UpcomingInterviewsPage />
    : route.name === 'audience-page' ? <AudienceEditorPage key={route.audience} audienceId={route.audience} />
    : <AudiencesPage editing={route.audience} />
  const current =
    route.name === 'overview' ? { section: 'Overview' }
    : route.name === 'screeners' ? { section: 'Screener' }
    : route.name === 'interviews' ? { section: 'Fielding', item: 'Upcoming Interviews' }
    : { section: 'Audience Profiles' }
  // The editor's last crumb is the profile's saved name (what the page is about), not the action
  const edited = route.name === 'audience-page' ? audiences.find((a) => a.id === route.audience) : undefined
  const crumbs =
    route.name === 'audiences' ? { page: 'Audience Profiles' }
    : route.name === 'screeners' ? { page: 'Screener' }
    : route.name === 'interviews' ? { page: 'Upcoming Interviews' }
    : route.name === 'audience-page' ? {
      parent: { label: 'Audience Profiles', route: { name: 'audiences' } as const },
      page: route.audience === 'new' ? 'New audience profile' : edited ? audienceLabel(edited) : 'Audience profile not found',
    }
    : {}

  return (
    <div className={projectNavOpen ? 'is-project-nav-open' : undefined}>
      <OrgRail />
      <AppHeader
        navOpen={projectNavOpen}
        onToggleNav={() => setProjectNavOpen(!projectNavOpen)}
        {...crumbs}
      />
      <ProjectSidebar
        hidden={!projectNavOpen}
        current={current}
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
function useFocusTitleOnPageChange(key: string) {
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
