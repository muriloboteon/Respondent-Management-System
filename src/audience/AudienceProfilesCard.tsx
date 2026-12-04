import { Button } from '@discuss-ds/ui'
import { Icon } from '../components/Icon'
import { routeHash } from '../study/router'
import { editorRoute, useEditorVersion } from './editorVersion'
import { audienceLabel, type ProjectAudience } from './model'

/**
 * The Audience Profiles card on the Overview. One action per card, as for every Overview card:
 * with no profiles yet it asks who the project is for and offers to create one; with some it
 * lists their names (read only) and links to the Audience Profiles page, where they're edited.
 */
export function AudienceProfilesCard({ audiences }: { audiences: readonly ProjectAudience[] }) {
  const empty = audiences.length === 0
  const version = useEditorVersion()
  return (
    <section className="card overview-card" aria-labelledby="overview-audiences-h">
      <header className="overview-card-head">
        <h2 id="overview-audiences-h">Audience Profiles</h2>
        {!empty && (
          <Button asChild variant="outline">
            <a href={routeHash({ name: 'audiences' })}>Manage</a>
          </Button>
        )}
      </header>

      {empty ? (
        <>
          <p className="overview-card-lead">Who is this project for?</p>
          <p className="overview-card-text">Describe the groups you want to hear from, before setting up anything else.</p>
          <Button asChild variant="outline">
            <a href={routeHash(editorRoute(version, 'new'))}>
              <Icon name="plus" />
              Create audience profile
            </a>
          </Button>
        </>
      ) : (
        <ul className="overview-profiles">
          {audiences.map((a) => <li key={a.id}>{audienceLabel(a)}</li>)}
        </ul>
      )}
    </section>
  )
}
