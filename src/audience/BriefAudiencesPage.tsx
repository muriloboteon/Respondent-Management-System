import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { respondents } from '@data/respondents'
import { Checkbox } from '../components/Checkbox'
import { Icon } from '../components/Icon'
import { navigate, routeHash } from '../study/router'
import { PROJECT_NAME } from '../study/project'
import { DRAFT_MS, accept, draftFromBrief, writeDescription, type Suggestion } from './ai'
import { CriteriaChips } from './CriteriaChips'
import { SuggestionList } from './SuggestionList'
import { DESCRIPTION_MAX, MAX_AUDIENCES, NAME_MAX, criteriaCount, membersOf, type AudienceDraft } from './model'
import type { SegmentKey } from '@data/respondents'
import { addAudiences, useProjectAudiences } from './store'

/** Demographic briefs, so the mock has something to read (Women from Uruguay is from the Nov 18 call). */
const EXAMPLES = [
  'Women from Uruguay with medium income',
  'Young urban students in Brazil and retired men in the US',
  'Latin American parents on a low income',
]

interface Item {
  draft: AudienceDraft
  suggestions: Suggestion[]
  include: boolean
  /** Once the user edits the description, accepting a suggestion no longer rewrites it. */
  ownDescription: boolean
}

/**
 * Audiences from a brief, started on the overview: upload a brief (or paste or describe it), the AI
 * drafts the audiences it finds, maps them to the project's segments, and suggests what the
 * segments can't express yet. For each draft: approve it, fine-tune it, or leave it out.
 */
export function BriefAudiencesPage({ navToggle }: { navToggle: ReactNode }) {
  const audiences = useProjectAudiences()
  const room = MAX_AUDIENCES - audiences.length
  const [text, setText] = useState('')
  const [file, setFile] = useState<string | null>(null)
  const [drafting, setDrafting] = useState(false)
  const [items, setItems] = useState<Item[] | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const canDraft = (text.trim() !== '' || file !== null) && !drafting && room > 0

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f.name)
    // A plain-text brief is read in; other formats only lend their name in this prototype.
    if (/\.(txt|md)$/i.test(f.name)) f.text().then((t) => setText(t.slice(0, 4000))).catch(() => {})
  }

  const draft = (e: FormEvent) => {
    e.preventDefault()
    if (!canDraft) return
    setDrafting(true)
    timer.current = window.setTimeout(() => {
      const source = file ?? undefined
      const read = text.trim() || (file ?? '').replace(/\.[a-z]+$/i, '').replace(/[-_]+/g, ' ')
      let left = room
      setItems(
        draftFromBrief(read, source).map((d) => {
          const include = left > 0 && criteriaCount(d.audience) > 0
          if (include) left--
          return { draft: d.audience, suggestions: d.suggestions, include, ownDescription: false }
        }),
      )
      setDrafting(false)
    }, DRAFT_MS)
  }

  const change = (i: number, next: (item: Item) => Item) => setItems((prev) => prev && prev.map((it, j) => (j === i ? next(it) : it)))
  const withDraft = (it: Item, d: AudienceDraft): Item => ({
    ...it,
    draft: it.ownDescription ? d : { ...d, description: writeDescription(d, '') },
    include: it.include && criteriaCount(d) > 0,
  })

  const chosen = items?.filter((it) => it.include) ?? []
  const nameMissing = chosen.some((it) => !it.draft.name.trim())

  const add = () => {
    if (chosen.length === 0 || nameMissing) return
    addAudiences(chosen.map((it) => ({ ...it.draft, name: it.draft.name.trim(), description: it.draft.description.trim() })))
    navigate({ name: 'overview' })
  }

  return (
    <div className="describe brief-audiences">
      <nav className="crumbs" aria-label="Breadcrumb">
        <a href={routeHash({ name: 'overview' })}>{PROJECT_NAME}</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Draft audiences from a brief</span>
      </nav>
      <header className="study-head">
        <div className="title-group">
          {navToggle}
          <div>
            <h1 id="page-title" tabIndex={-1}>Who is this project for?</h1>
            <p className="page-sub">
              Upload your research brief, or paste or describe it. The AI finds the audiences in it and matches them to your
              demographic segments. Nothing is added until you approve it.
            </p>
          </div>
        </div>
      </header>

      {room <= 0 ? (
        <section className="placeholder-card">
          <h2>This project has {MAX_AUDIENCES} audiences</h2>
          <p>That&apos;s the most a project can have. Delete one on the overview to draft another.</p>
          <div className="card-actions">
            <a className="btn btn-outline" href={routeHash({ name: 'overview' })}>
              <Icon name="arrowLeft" />
              Back to the overview
            </a>
          </div>
        </section>
      ) : items === null ? (
        <form onSubmit={draft} noValidate>
          <section className="card describe-card">
            <label className="sr-only" htmlFor="brief-text">Your brief or a description of your audiences</label>
            <textarea
              id="brief-text"
              className="describe-input"
              rows={5}
              value={text}
              disabled={drafting}
              placeholder="Paste your brief, or say who you want to talk to. For example: women from Uruguay with medium income."
              onChange={(e) => setText(e.target.value)}
            />
            <div className="describe-tools">
              <label className="btn btn-outline btn-sm file-btn">
                <Icon name="upload" />
                {file ? 'Replace brief' : 'Upload a brief'}
                <input type="file" className="sr-only" accept=".pdf,.doc,.docx,.txt,.md" disabled={drafting} onChange={onFile} />
              </label>
              {file && (
                <span className="tag tag-lg removable">
                  {file}
                  <button type="button" className="chip-remove" aria-label={`Remove ${file}`} onClick={() => setFile(null)}>
                    <Icon name="x" small />
                  </button>
                </span>
              )}
            </div>
            {!drafting && (
              <div className="describe-examples">
                <span className="help">Try an example:</span>
                {EXAMPLES.map((ex) => (
                  <button key={ex} type="button" className="suggestion" onClick={() => setText(ex)}>{ex}</button>
                ))}
              </div>
            )}
            {file && !/\.(txt|md)$/i.test(file) && (
              <p className="help">In this prototype the AI can only read .txt and .md files. Add a line about who the audiences are too.</p>
            )}
          </section>
          <p className="help brief-room">
            The project has {audiences.length} of {MAX_AUDIENCES} audiences, so you can add {room} more.
          </p>
          <div className="describe-actions">
            <a className="btn btn-outline" href={routeHash({ name: 'overview' })}>Cancel</a>
            <button type="submit" className="btn btn-primary" disabled={!canDraft}>
              <Icon name="sparkle" />
              {drafting ? 'Drafting audiences…' : 'Draft audiences'}
            </button>
          </div>
          {drafting && (
            <p className="drafting-title" role="status">
              <span className="drafting-mark is-spinning" aria-hidden="true" />
              Reading the brief and matching it to your segments…
            </p>
          )}
        </form>
      ) : (
        <section aria-labelledby="drafts-h">
          <h2 className="drafts-title" id="drafts-h">
            {items.length === 1 ? 'The AI found 1 audience' : `The AI found ${items.length} audiences`}
          </h2>
          <p className="help drafts-help">
            Check each one: fine-tune its name and description, add or dismiss the AI&apos;s suggestions, and untick what you
            don&apos;t want. You can add {room} more {room === 1 ? 'audience' : 'audiences'} to this project.
          </p>
          <ul className="brief-draft-list">
            {items.map((it, i) => (
              <li key={i}>
                <DraftCard
                  index={i}
                  item={it}
                  full={!it.include && chosen.length >= room}
                  onToggle={() => change(i, (x) => ({ ...x, include: !x.include }))}
                  onName={(name) => change(i, (x) => ({ ...x, draft: { ...x.draft, name } }))}
                  onDescription={(description) => change(i, (x) => ({ ...x, ownDescription: true, draft: { ...x.draft, description } }))}
                  onRemoveCriterion={(key) => change(i, (x) => withDraft(x, { ...x.draft, criteria: { ...x.draft.criteria, [key]: [] } }))}
                  onRemoveNew={(id) => change(i, (x) => withDraft(x, { ...x.draft, newSegments: x.draft.newSegments.filter((s) => s.id !== id) }))}
                  onAccept={(s) =>
                    change(i, (x) => {
                      const next = withDraft({ ...x, suggestions: x.suggestions.filter((y) => y.id !== s.id) }, accept(x.draft, s))
                      // Taking a suggestion that gives it criteria puts it back in, if there's room.
                      return { ...next, include: next.include || (criteriaCount(next.draft) > 0 && chosen.length < room && !x.include) }
                    })
                  }
                  onDismiss={(s) => change(i, (x) => ({ ...x, suggestions: x.suggestions.filter((y) => y.id !== s.id) }))}
                />
              </li>
            ))}
          </ul>
          <div className="describe-actions">
            <button type="button" className="btn btn-outline" onClick={() => setItems(null)}>
              <Icon name="arrowLeft" />
              Start over
            </button>
            {nameMissing && <span className="field-error">Every audience you add needs a name.</span>}
            <button type="button" className="btn btn-primary" disabled={chosen.length === 0 || nameMissing} onClick={add}>
              <Icon name="plus" />
              Add {chosen.length} {chosen.length === 1 ? 'audience' : 'audiences'}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

function DraftCard({ index, item, full, onToggle, onName, onDescription, onRemoveCriterion, onRemoveNew, onAccept, onDismiss }: {
  index: number
  item: Item
  /** The project would go over the limit if this one were ticked. */
  full: boolean
  onToggle: () => void
  onName: (name: string) => void
  onDescription: (description: string) => void
  onRemoveCriterion: (key: SegmentKey) => void
  onRemoveNew: (id: string) => void
  onAccept: (s: Suggestion) => void
  onDismiss: (s: Suggestion) => void
}) {
  const { draft: d, suggestions, include } = item
  const empty = criteriaCount(d) === 0
  const count = membersOf(d).length
  const id = `draft-${index}`
  return (
    <article className={['card', 'brief-draft', include && 'is-on'].filter(Boolean).join(' ')} aria-labelledby={`${id}-name-label`}>
      <div className="brief-draft-head">
        <label className="check-label">
          <Checkbox checked={include} disabled={empty || full} onChange={onToggle} />
          <span id={`${id}-name-label`}>{include ? 'Add this audience' : 'Leave out'}</span>
        </label>
        {full && <span className="help">At the limit of {MAX_AUDIENCES}: untick another to add this one.</span>}
      </div>

      <label className="form-label">
        Name
        <input className="input" value={d.name} maxLength={NAME_MAX} onChange={(e) => onName(e.target.value)} />
      </label>
      <label className="form-label">
        Description
        <textarea className="input textarea" rows={2} value={d.description} maxLength={DESCRIPTION_MAX} onChange={(e) => onDescription(e.target.value)} />
      </label>

      <div className="brief-draft-block">
        <h3 className="form-label">Uses your segments</h3>
        {empty ? (
          <p className="help">None of your segments matches this group yet. Add a suggestion below, or leave it out.</p>
        ) : (
          <>
            <CriteriaChips criteria={d.criteria} onRemove={onRemoveCriterion} />
            {d.newSegments.length > 0 && (
              <ul className="chip-list" aria-label="New segments">
                {d.newSegments.map((s) => (
                  <li key={s.id} className="tag tag-mid removable">
                    New segment · {s.name}: {s.value}
                    <button type="button" className="chip-remove" aria-label={`Remove ${s.name}`} onClick={() => onRemoveNew(s.id)}>
                      <Icon name="x" small />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      {suggestions.length > 0 && <SuggestionList title="Suggested by the AI" suggestions={suggestions} onAccept={onAccept} onDismiss={onDismiss} />}

      <p className="audience-match">
        <Icon name="user" />
        <span>
          {d.newSegments.length > 0
            ? 'No one in the grid yet: nobody has a value for the new segment.'
            : empty
              ? 'No criteria, so no one in the grid.'
              : `${count} of ${respondents.length} respondents in the grid match.`}
        </span>
      </p>
    </article>
  )
}
