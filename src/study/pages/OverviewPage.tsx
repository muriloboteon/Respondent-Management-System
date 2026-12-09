import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@discuss-ds/ui'
import { AudienceProfilesCard } from '../../audience/AudienceProfilesCard'
import { useProjectAudiences } from '../../audience/store'
import { navigate } from '../router'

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
export function OverviewPage() {
  const audiences = useProjectAudiences()
  const [firstSide, ...restSide] = SIDE
  const card = <AudienceProfilesCard audiences={audiences} />
  return (
    <div className="page-frame">
      <header className="page-head">
        <h1 id="page-title" tabIndex={-1}>Overview</h1>
        <div className="page-actions">
          {/* Self-Paced opens the study builder; the others do nothing yet */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button>Create Study</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => navigate({ name: 'study-new' })}>Self-Paced</DropdownMenuItem>
              <DropdownMenuItem>Option 2</DropdownMenuItem>
              <DropdownMenuItem>Option 3</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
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
    </div>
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
