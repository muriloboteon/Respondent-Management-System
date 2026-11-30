import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Icon } from '../components/Icon'
import { WRITE_MS, accept, suggestCriteria, type Suggestion } from './ai'
import { SuggestionList } from './SuggestionList'
import { menuJustClosed } from './segments/menus'
import { SegmentsPicker } from './segments/SegmentsPicker'
import { DESCRIPTION_MAX, NAME_MAX, blankDraft, criteriaCount, criteriaEntries, type AudienceDraft, type ProjectAudience } from './model'
import { addAudiences, deleteAudience, updateAudience } from './store'

type Errors = Partial<Record<'name' | 'description' | 'criteria', string>>

function validate(d: AudienceDraft): Errors {
  const errors: Errors = {}
  if (!d.name.trim()) errors.name = 'Give the audience profile a name.'
  if (!d.description.trim()) errors.description = 'Say who this audience profile is.'
  if (criteriaCount(d) === 0) errors.criteria = 'Add at least one segment and pick a value in it.'
  return errors
}

/**
 * Creates or edits one project audience in a modal over the Audiences page: name, description and
 * criteria as rows ("Segment is any of values").
 * Nothing is saved until Create or Save, so Cancel (or Escape) leaves the audience as it was.
 */
export function AudienceEditor({ audience, onClose }: {
  /** The audience to edit, or undefined for a new one. */
  audience?: ProjectAudience
  onClose: () => void
}) {
  const [draft, setDraft] = useState<AudienceDraft>(() => audience ?? blankDraft())
  const [errors, setErrors] = useState<Errors>({})
  const [confirmDelete, setConfirmDelete] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // A native modal: the page behind is inert and focus is kept inside. Focus starts on the name
  // and goes back to the link that opened it.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = dialogRef.current!
    dialog.showModal()
    document.body.classList.add('scroll-lock')
    dialog.querySelector<HTMLInputElement>('#audience-editor-name')?.focus()
    return () => {
      dialog.close()
      document.body.classList.remove('scroll-lock')
      opener?.focus()
    }
  }, [])

  const patch = (p: Partial<AudienceDraft>) => {
    setDraft((d) => ({ ...d, ...p }))
    setErrors((e) => {
      const next = { ...e }
      for (const k of Object.keys(p)) delete next[k === 'newSegments' ? 'criteria' : (k as keyof Errors)]
      return next
    })
  }

  // The AI's criteria from the description: null until asked, then what is left to add or dismiss.
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null)
  const [suggesting, setSuggesting] = useState(false)
  const canSuggest = draft.description.trim() !== '' && !suggesting

  const suggest = () => {
    setSuggesting(true)
    timer.current = window.setTimeout(() => {
      setSuggestions(suggestCriteria(draft))
      setSuggesting(false)
    }, WRITE_MS)
  }
  const take = (list: Suggestion[]) => {
    let next = draft
    for (const s of list) next = accept(next, s)
    patch({ criteria: next.criteria, newSegments: next.newSegments })
    const ids = new Set(list.map((s) => s.id))
    drop((s) => ids.has(s.id))
  }
  const dismiss = (s: Suggestion) => drop((x) => x.id === s.id)
  // Once every suggestion is added or dismissed, the block goes away.
  const drop = (gone: (s: Suggestion) => boolean) =>
    setSuggestions((prev) => {
      const left = prev?.filter((s) => !gone(s)) ?? []
      return left.length > 0 ? left : null
    })

  const save = () => {
    const found = validate(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      dialogRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], .criteria-error')?.focus()
      return
    }
    // Empty rows left in the builder aren't criteria.
    const criteria = Object.fromEntries(criteriaEntries(draft.criteria))
    const clean = { ...draft, criteria, name: draft.name.trim(), description: draft.description.trim() }
    if (audience) updateAudience(audience.id, clean)
    else addAudiences([clean])
    onClose()
  }

  const remove = () => {
    if (audience) deleteAudience(audience.id)
    onClose()
  }


  return createPortal(
    <dialog
      ref={dialogRef}
      id="audience-editor"
      className="modal audience-modal"
      aria-labelledby="audience-editor-title"
      onCancel={(e) => {
        e.preventDefault()
        // Escape that closed a menu, or the delete confirmation, doesn't close the modal too.
        if (!menuJustClosed() && !confirmDelete) onClose()
      }}
    >
      <div className="modal-head">
        <div>
          <h2 id="audience-editor-title">{audience ? 'Edit audience profile' : 'New audience profile'}</h2>
          <p className="modal-sub">Who this audience profile is, and the segments that define it.</p>
        </div>
        <button type="button" className="icon-btn bordered" aria-label="Close" onClick={onClose}>
          <Icon name="x" />
        </button>
      </div>

      <div className="modal-body audience-editor">

        <label className="form-label">
          Name
          <input
            id="audience-editor-name"
            className="input"
            value={draft.name}
            maxLength={NAME_MAX}
            placeholder="For example: Women in Uruguay, medium income"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? 'audience-name-error' : undefined}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        {errors.name && <FieldError id="audience-name-error">{errors.name}</FieldError>}

        <div className="audience-desc">
          <label className="form-label" htmlFor="audience-editor-desc">Description</label>
          <textarea
            id="audience-editor-desc"
            className="input textarea"
            rows={3}
            value={draft.description}
            maxLength={DESCRIPTION_MAX}
            placeholder="Who they are and why this project wants to hear from them."
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={errors.description ? 'audience-desc-error' : undefined}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </div>
        {errors.description && <FieldError id="audience-desc-error">{errors.description}</FieldError>}

        <section className="audience-criteria" aria-labelledby="audience-criteria-h">
          <div className="audience-criteria-head">
            <h3 className="form-label" id="audience-criteria-h">Criteria</h3>
            <p className="help">Pick a segment and its values. People must match every criterion.</p>
          </div>
          {draft.newSegments.length > 0 && (
            <ul className="chip-list" aria-label="New segments">
              {draft.newSegments.map((s) => (
                <li key={s.id} className="tag tag-mid removable">
                  New segment · {s.name}: {s.value}
                  <button type="button" className="chip-remove" aria-label={`Remove ${s.name}`} onClick={() => patch({ newSegments: draft.newSegments.filter((x) => x.id !== s.id) })}>
                    <Icon name="x" small />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {/* The two ways to add criteria sit together, under the rows */}
          <SegmentsPicker
            value={draft.criteria}
            onChange={(criteria) => patch({ criteria })}
            actions={
              <button
                type="button"
                className="criteria-add"
                disabled={!canSuggest}
                title={draft.description.trim() ? undefined : 'Write a description first'}
                onClick={suggest}
              >
                <Icon name="sparkle" small />
                {suggesting ? 'Reading the description…' : 'Suggest from description'}
              </button>
            }
          />
          {suggestions !== null &&
            (suggestions.length > 0 ? (
              <SuggestionList
                title="Suggested from your description"
                suggestions={suggestions}
                onAccept={(s) => take([s])}
                onDismiss={dismiss}
                onAcceptAll={() => take(suggestions)}
              />
            ) : (
              <p className="audience-suggest-empty" role="status">
                <Icon name="sparkle" />
                <span>Nothing new to suggest. Say who they are in the description (gender, country, age, income) and try again.</span>
                <button type="button" className="icon-btn" aria-label="Hide" title="Hide" onClick={() => setSuggestions(null)}>
                  <Icon name="x" />
                </button>
              </p>
            ))}
          {errors.criteria && (
            <p className="field-error criteria-error" tabIndex={-1}>
              <Icon name="warningCircleFill" small />
              {errors.criteria}
            </p>
          )}
        </section>
      </div>

      {/* Delete on the left of the footer, apart from Cancel and Save */}
      <div className="modal-foot">
        {audience && (
          <button type="button" className="btn btn-ghost audience-delete" onClick={() => setConfirmDelete(true)}>
            <Icon name="trash" />
            Delete
          </button>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={save}>{audience ? 'Save' : 'Create audience profile'}</button>
        </div>
      </div>

      {confirmDelete && audience && (
        <ConfirmDialog
          title={`Delete “${audience.name}”?`}
          confirmLabel="Delete"
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        >
          People stay in the grid; they just won&apos;t be sorted into this audience profile any more.
        </ConfirmDialog>
      )}
    </dialog>,
    document.body,
  )
}


function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p className="field-error" id={id}>
      <Icon name="warningCircleFill" small />
      {children}
    </p>
  )
}
