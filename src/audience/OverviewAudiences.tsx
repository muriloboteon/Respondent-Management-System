import { useState } from 'react'
import { respondents, type SegmentKey } from '@data/respondents'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { FloatingMenu } from '../components/FloatingMenu'
import { Icon } from '../components/Icon'
import { useHoverTooltip } from '../components/Tooltip'
import { navigate, routeHash } from '../study/router'
import { AudienceEditor } from './AudienceEditor'
import { viewInGrid } from './gridLink'
import { MAX_AUDIENCES, audienceLabel, criteriaEntries, matches, membersOf, type ProjectAudience } from './model'
import { deleteAudience, useProjectAudiences } from './store'

/** Zones in short words, for the one-line summary. */
const ZONE_SHORT: Record<string, string> = {
  AFR: 'Africa',
  APAC: 'Asia-Pacific',
  EUR: 'Europe',
  NAZ: 'North America',
  MAZ: 'Central America & Caribbean',
  SAZ: 'South America',
}
const SUMMARY_MAX = 4

/**
 * Who an audience is, in one line of plain values: "Female · Medium income · South America".
 * Values of one segment are joined with commas (any of them), segments with dots (all of them).
 */
function summaryOf(a: ProjectAudience): { text: string; more: number } {
  const parts = criteriaEntries(a.criteria).map(([key, values]: [SegmentKey, string[]]) =>
    values.map((v) => (key === 'zone' ? (ZONE_SHORT[v] ?? v) : v)).join(', '),
  )
  return { text: parts.slice(0, SUMMARY_MAX).join(' · '), more: Math.max(0, parts.length - SUMMARY_MAX) }
}

/**
 * The project's audiences on the overview, as a compact list: one row per audience with its name,
 * who it is in one line, and how many people in the grid it holds. Add, edit, delete and "view in
 * grid" all start here (Nov 18 call with the PM). It takes the Personal Meeting Room card's spot.
 *
 * `editing` comes from the route: an audience id, 'new', or undefined when no editor is open.
 */
export function OverviewAudiences({ editing }: { editing?: string }) {
  const audiences = useProjectAudiences()
  const full = audiences.length >= MAX_AUDIENCES
  const editingAudience = editing && editing !== 'new' ? audiences.find((a) => a.id === editing) : undefined
  const editorOpen = editing === 'new' ? !full : editingAudience !== undefined
  const closeEditor = () => navigate({ name: 'overview' })
  const unassigned = respondents.filter((r) => !audiences.some((a) => matches(r, a))).length

  const [menu, setMenu] = useState<'add' | { row: string } | null>(null)
  const [deleting, setDeleting] = useState<ProjectAudience | null>(null)
  const { tooltip, show, hide } = useHoverTooltip()

  return (
    <section className="card overview-audiences" aria-labelledby="overview-audiences-h">
      <header className="oa-head">
        <h2 id="overview-audiences-h">Audiences</h2>
        {audiences.length > 0 && (
          <div className="oa-head-actions">
            <span className="oa-limit">{audiences.length} of {MAX_AUDIENCES}</span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              data-menu-anchor="oa-add"
              aria-haspopup="menu"
              aria-expanded={menu === 'add'}
              disabled={full}
              title={full ? `A project can have up to ${MAX_AUDIENCES} audiences. Delete one to add another.` : undefined}
              onClick={() => setMenu(menu === 'add' ? null : 'add')}
            >
              <Icon name="plus" />
              Add audience
              <Icon name="caretDown" />
            </button>
          </div>
        )}
      </header>

      {audiences.length === 0 ? (
        <div className="oa-empty">
          <p className="oa-empty-title">Who is this project for?</p>
          <p className="oa-empty-text">
            Define up to {MAX_AUDIENCES} audiences. People in the grid are sorted into them by their segments.
          </p>
          <div className="oa-empty-actions">
            <a className="btn btn-primary btn-sm" href={routeHash({ name: 'overview-audiences-ai' })}>
              <Icon name="sparkle" />
              Draft from a brief
            </a>
            <a className="btn btn-outline btn-sm" href={routeHash({ name: 'overview', audience: 'new' })}>
              Create manually
            </a>
          </div>
        </div>
      ) : (
        <>
          <ul className="oa-list">
            {audiences.map((a) => {
              const { text, more } = summaryOf(a)
              const count = membersOf(a).length
              return (
                <li key={a.id} className="oa-row">
                  <div className="oa-main">
                    <div className="oa-name-line">
                      {/* The name's link covers the row: the row opens the audience */}
                      <a className="oa-name" href={routeHash({ name: 'overview', audience: a.id })}>{audienceLabel(a)}</a>
                      {a.origin === 'ai' && (
                        <span
                          className="oa-ai"
                          role="img"
                          aria-label={a.source ? `Drafted by AI from ${a.source}` : 'Drafted by AI'}
                          onMouseEnter={(e) => show(e.currentTarget, a.source ? `Drafted by AI from ${a.source}` : 'Drafted by AI')}
                          onMouseLeave={hide}
                        >
                          <Icon name="sparkle" small />
                        </span>
                      )}
                    </div>
                    <p className="oa-summary">
                      {text || <span className="oa-muted">No criteria yet</span>}
                      {more > 0 && <span className="oa-more"> +{more}</span>}
                    </p>
                  </div>
                  <span className="oa-count">
                    {count} {count === 1 ? 'respondent' : 'respondents'}
                  </span>
                  <button
                    type="button"
                    className="icon-btn oa-row-menu"
                    data-menu-anchor={`oa-row-${a.id}`}
                    aria-haspopup="menu"
                    aria-expanded={typeof menu === 'object' && menu?.row === a.id}
                    aria-label={`Actions for ${audienceLabel(a)}`}
                    onClick={() => setMenu({ row: a.id })}
                  >
                    <Icon name="dotsHorizontal" />
                  </button>
                </li>
              )
            })}
          </ul>
          {unassigned > 0 && (
            <p className="oa-note">
              <Icon name="user" small />
              <span>
                {unassigned} {unassigned === 1 ? 'person in the grid isn’t' : 'people in the grid aren’t'} in any audience
              </span>
              <button type="button" className="btn-link" onClick={() => viewInGrid(null)}>View in grid</button>
            </p>
          )}
        </>
      )}

      {menu === 'add' && (
        <FloatingMenu
          anchorKey="oa-add"
          label="Add audience"
          align="end"
          width={240}
          onClose={() => setMenu(null)}
          items={[
            { label: 'Draft from a brief', description: 'The AI finds the audiences in it', icon: 'sparkle', onSelect: () => navigate({ name: 'overview-audiences-ai' }) },
            { label: 'Create manually', icon: 'plus', onSelect: () => navigate({ name: 'overview', audience: 'new' }) },
          ]}
        />
      )}
      {typeof menu === 'object' && menu !== null && (() => {
        const a = audiences.find((x) => x.id === menu.row)
        if (!a) return null
        return (
          <FloatingMenu
            anchorKey={`oa-row-${a.id}`}
            label={`Actions for ${audienceLabel(a)}`}
            align="end"
            width={200}
            onClose={() => setMenu(null)}
            items={[
              { label: 'Edit', icon: 'pencil', onSelect: () => navigate({ name: 'overview', audience: a.id }) },
              { label: 'View in grid', icon: 'arrowSquareOut', onSelect: () => viewInGrid(a.id) },
              { label: 'Delete', icon: 'trash', danger: true, separatorBefore: true, onSelect: () => setDeleting(a) },
            ]}
          />
        )
      })()}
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
          People stay in the grid; they just won&apos;t be sorted into this audience any more.
        </ConfirmDialog>
      )}
      {tooltip}

      {editorOpen && <AudienceEditor key={editing} audience={editingAudience} onClose={closeEditor} />}
    </section>
  )
}
