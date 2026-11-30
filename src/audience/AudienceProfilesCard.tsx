import { Icon } from '../components/Icon'
import { routeHash } from '../study/router'
import { audienceLabel, type ProjectAudience } from './model'

/**
 * The Audience Profiles card on the Overview. One action per card, as for every Overview card:
 * with no profiles yet it asks who the project is for and offers to create one; with some it
 * lists their names (read only) and links to the Audience Profiles page, where they're edited.
 */
export function AudienceProfilesCard({ audiences }: { audiences: readonly ProjectAudience[] }) {
  const empty = audiences.length === 0
  return (
    <section className="card overview-card" aria-labelledby="overview-audiences-h">
      <header className="overview-card-head">
        <span className="overview-card-icon" aria-hidden="true">
          <Icon name="user" />
        </span>
        <h2 id="overview-audiences-h">Audience Profiles</h2>
        {!empty && (
          <a className="overview-card-link" href={routeHash({ name: 'audiences' })}>Manage</a>
        )}
      </header>

      {empty ? (
        <>
          <p className="overview-card-lead">Who is this project for?</p>
          <p className="overview-card-text">Describe the groups you want to hear from, before setting up anything else.</p>
          <a className="btn btn-outline btn-sm" href={routeHash({ name: 'audiences', audience: 'new' })}>
            <Icon name="plus" />
            Create audience profile
          </a>
        </>
      ) : (
        <ul className="overview-profiles">
          {audiences.map((a) => <li key={a.id}>{audienceLabel(a)}</li>)}
        </ul>
      )}
    </section>
  )
}
