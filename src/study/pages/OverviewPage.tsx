import type { ReactNode } from 'react'
import { AudienceProfilesCard } from '../../audience/AudienceProfilesCard'
import { useProjectAudiences } from '../../audience/store'

/** One placeholder card: its height, then its lines as widths (%); the first line is the title. */
type Skeleton = { height: number; lines: number[] }

/** The Figma "Project overview" frame (Respondent Management - Explorations, 267:128). */
const MAIN: Skeleton[] = [
  { height: 140, lines: [35, 80, 50] },
  { height: 140, lines: [35, 80, 50] },
  { height: 160, lines: [40, 70, 55] },
  { height: 140, lines: [30, 100, 100, 100] },
]
const SIDE: Skeleton[] = [
  { height: 120, lines: [50, 40] },
  { height: 160, lines: [45, 90, 60] },
  { height: 220, lines: [55, 90, 80, 80, 80, 80] },
  { height: 160, lines: [50, 90, 60] },
]

/**
 * Overview: the project's home. Everything on it is a placeholder for content outside this
 * prototype, except the Audience Profiles card in the side column: first while the project has
 * none (it's the first setup step), second once it has some.
 */
export function OverviewPage({ navToggle }: { navToggle: ReactNode }) {
  const audiences = useProjectAudiences()
  const [firstSide, ...restSide] = SIDE
  const card = <AudienceProfilesCard audiences={audiences} />
  return (
    <>
      <header className="page-head">
        <div className="title-group">
          {navToggle}
          <h1 id="page-title" tabIndex={-1}>Overview</h1>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary">Primary action</button>
        </div>
      </header>
      <div className="overview-layout">
        <div className="overview-column">
          {MAIN.map((s, i) => <Placeholder key={i} {...s} />)}
        </div>
        <aside className="overview-column" aria-label="Project setup">
          {audiences.length === 0 ? (
            <>
              {card}
              <Placeholder {...firstSide} />
            </>
          ) : (
            <>
              <Placeholder {...firstSide} />
              {card}
            </>
          )}
          {restSide.map((s, i) => <Placeholder key={i} {...s} />)}
        </aside>
      </div>
    </>
  )
}

/** A grey card standing in for content that isn't designed yet: a title bar and a few lines. */
function Placeholder({ height, lines }: Skeleton) {
  const [title, ...text] = lines
  return (
    <div className="overview-placeholder" style={{ minHeight: height }} aria-hidden="true">
      <span className="overview-placeholder-title" style={{ width: `${title}%` }} />
      {text.map((w, i) => <span key={i} className="overview-placeholder-line" style={{ width: `${w}%` }} />)}
    </div>
  )
}
