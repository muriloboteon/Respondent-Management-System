import { useState, type ReactNode } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { FloatingMenu } from '../components/FloatingMenu'
import { Icon } from '../components/Icon'
import { navigate, routeHash } from '../study/router'
import { AudienceEditor } from './AudienceEditor'
import { MAX_AUDIENCES, audienceLabel, criteriaEntries, segmentLabel, type ProjectAudience } from './model'
import { deleteAudience, useProjectAudiences } from './store'

/** Zones in short words, for the criteria chips. */
const ZONE_SHORT: Record<string, string> = {
  AFR: 'Africa',
  APAC: 'Asia-Pacific',
  EUR: 'Europe',
  NAZ: 'North America',
  MAZ: 'Central America & Caribbean',
  SAZ: 'South America',
}

/** The criteria as chip labels, one per segment: "Gender: Female", "Zone: South America". */
function criteriaChips(a: ProjectAudience): string[] {
  return [
    ...criteriaEntries(a.criteria).map(([key, values]) => `${segmentLabel(key)}: ${values.map((v) => (key === 'zone' ? (ZONE_SHORT[v] ?? v) : v)).join(', ')}`),
    ...a.newSegments.map((s) => `${s.name}: ${s.value}`),
  ]
}

/**
 * The Audience Profiles page: the project's profiles (five at most) as cards one below the other, each with
 * its name, who it is in plain words and its criteria. A card opens its editor; edit, "view in
 * grid" and delete are in its menu. The Overview only links here.
 *
 * `editing` comes from the route: an audience id, 'new', or undefined when no editor is open.
 */
export function AudiencesPage({ navToggle, editing }: { navToggle: ReactNode; editing?: string }) {
  const audiences = useProjectAudiences()
  const full = audiences.length >= MAX_AUDIENCES
  const editingAudience = editing && editing !== 'new' ? audiences.find((a) => a.id === editing) : undefined
  const editorOpen = editing === 'new' ? !full : editingAudience !== undefined
  const closeEditor = () => navigate({ name: 'audiences' })

  /** The card whose actions menu is open. */
  const [menu, setMenu] = useState<{ id: string } | null>(null)
  const [deleting, setDeleting] = useState<ProjectAudience | null>(null)
  const menuAudience = menu ? audiences.find((x) => x.id === menu.id) : undefined

  return (
    <div className="audiences-page">
      <header className="page-head">
        <div className="title-group">
          {navToggle}
          <h1 id="page-title" tabIndex={-1}>Audience Profiles</h1>
        </div>
        {audiences.length > 0 && (
          <div className="page-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={full}
              title={full ? `A project can have up to ${MAX_AUDIENCES} audience profiles. Delete one to add another.` : undefined}
              onClick={() => navigate({ name: 'audiences', audience: 'new' })}
            >
              <Icon name="plus" />
              Add audience profile
            </button>
          </div>
        )}
      </header>

      {audiences.length === 0 ? (
        <section className="card oa-empty" aria-label="Audience profiles">
          <p className="oa-empty-title">Who is this project for?</p>
          <p className="oa-empty-text">
            Define up to {MAX_AUDIENCES} audience profiles. People in the grid are sorted into them by their segments.
          </p>
          <div className="oa-empty-actions">
            <a className="btn btn-primary btn-sm" href={routeHash({ name: 'audiences', audience: 'new' })}>
              <Icon name="plus" />
              Add audience profile
            </a>
          </div>
        </section>
      ) : (
        <ul className="profile-grid" aria-label="Audience profiles">
          {audiences.map((a) => {
            const chips = criteriaChips(a)
            return (
              <li key={a.id} className="profile-item">
                {/* The whole card is one button that opens the profile's editor */}
                <button type="button" className="card profile-card" onClick={() => navigate({ name: 'audiences', audience: a.id })}>
                  <span className="profile-card-name">{audienceLabel(a)}</span>
                  {a.description && <span className="profile-card-desc">{a.description}</span>}
                  {chips.length > 0 ? (
                    <span className="profile-card-criteria">
                      {chips.map((c) => <span key={c} className="tag">{c}</span>)}
                    </span>
                  ) : (
                    <span className="profile-card-empty">No segments yet</span>
                  )}
                </button>
                {/* Beside the card, not inside it: a button can't hold another button */}
                <button
                  type="button"
                  className="icon-btn profile-card-menu"
                  data-menu-anchor={`profile-${a.id}`}
                  aria-haspopup="menu"
                  aria-expanded={menu?.id === a.id}
                  aria-label={`Actions for ${audienceLabel(a)}`}
                  onClick={() => setMenu({ id: a.id })}
                >
                  <Icon name="dotsHorizontal" />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {menuAudience && (
        <FloatingMenu
          anchorKey={`profile-${menuAudience.id}`}
          label={`Actions for ${audienceLabel(menuAudience)}`}
          align="end"
          width={200}
          onClose={() => setMenu(null)}
          items={[
            { label: 'Edit', icon: 'pencil', onSelect: () => navigate({ name: 'audiences', audience: menuAudience.id }) },
            { label: 'Delete', icon: 'trash', danger: true, separatorBefore: true, onSelect: () => setDeleting(menuAudience) },
          ]}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete “${audienceLabel(deleting)}”?`}
          confirmLabel="Delete"
          onConfirm={() => {
            deleteAudience(deleting.id)
            setDeleting(null)
          }}
          onCancel={() => setDeleting(null)}
        >
          People stay in the grid; they just won&apos;t be sorted into this audience profile any more.
        </ConfirmDialog>
      )}

      {editorOpen && <AudienceEditor key={editing} audience={editingAudience} onClose={closeEditor} />}
    </div>
  )
}
