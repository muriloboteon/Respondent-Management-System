import { useId, useState, type KeyboardEvent, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@discuss-ds/ui'
import { Dropdown } from './Dropdown'
import { initialsFor, type Respondent } from '@data/respondents'
import { FloatingMenu } from './FloatingMenu'
import { Icon } from './Icon'
import { PanelText } from './PanelField'
import { PanelResize } from './PanelResize'
import { RespondentFields } from './RespondentFields'
import { Tag } from './Tag'
import { ASSIGN_ITEMS, withInterviewSessions } from './respondentActions'
import { QUALIFICATIONS, qualification, type Qualification } from '../table/qualification'
import { NAME_RULE } from '../table/respondentsTable'
import { screenerResponse, type ScreenerAnswer } from '../table/screener'

type TabId = 'details' | 'screener'
const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'details', label: 'Details' },
  { id: 'screener', label: 'Screener' },
]

/** Width limits for the docked side panel. */
export const DETAIL_MIN_W = 360
export const DETAIL_MAX_W = 720

function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

/** Plain text for every question type; a multi-select answer lists its options on one line. */
function AnswerValue({ a }: { a: ScreenerAnswer }) {
  return <span className={a.screenedOut ? 'screener-value is-out' : 'screener-value'}>{a.values.join(', ')}</span>
}

/** The screener's questions and the respondent's answers, with the result on top. */
function ScreenerTab({ r, readOnly, onQualificationChange }: { r: Respondent; readOnly: boolean; onQualificationChange: (next: Qualification) => void }) {
  const current = qualification(r)
  // Rows added in the table never took the screener: only the Qualification choice.
  if (r.noScreener) {
    return (
      <div className="screener-summary">
        {readOnly ? (
          current ? <Tag variant={current === 'Qualified' ? 'ok' : 'danger'}>{current}</Tag> : null
        ) : (
          <Dropdown
            label="Qualification"
            value={current}
            placeholder="Not set"
            options={QUALIFICATIONS}
            renderOption={(q) => <Tag variant={q === 'Qualified' ? 'ok' : 'danger'}>{q}</Tag>}
            onChange={onQualificationChange}
          />
        )}
        <span>No screener response: added by a team member.</span>
      </div>
    )
  }

  const response = screenerResponse(r)
  const total = response.answers.length + response.notAsked
  const summary = response.qualified
    ? `Completed ${shortDate(response.completedOn)} · ${total} questions`
    : `Screened out at question ${response.answers.length} of ${total} · ${shortDate(response.completedOn)}`

  return (
    <>
      <div className="screener-summary">
        {/* Same choice as the table's Qualification cell. View only: just the result. */}
        {readOnly ? (
          <Tag variant={current === 'Qualified' ? 'ok' : 'danger'}>{current}</Tag>
        ) : (
          <Dropdown
            label="Qualification"
            value={current}
            options={QUALIFICATIONS}
            renderOption={(q) => <Tag variant={q === 'Qualified' ? 'ok' : 'danger'}>{q}</Tag>}
            onChange={onQualificationChange}
          />
        )}
        <span>{summary}</span>
      </div>

      <ol className="screener-list">
        {response.answers.map((a, i) => (
          <li key={a.question.id} className="screener-item">
            <span className="screener-num" aria-hidden="true">Q{i + 1}</span>
            <div className="screener-qa">
              <p className="screener-q">{a.question.text}</p>
              <AnswerValue a={a} />
              {a.screenedOut && (
                <span className="screener-out">
                  <Icon name="warningCircleFill" small />
                  Screened out: {a.screenedOut}
                </span>
              )}
            </div>
          </li>
        ))}
        {response.notAsked > 0 && (
          <li className="screener-ended">
            The screener ended here, so the last {response.notAsked === 1 ? 'question wasn’t' : `${response.notAsked} questions weren’t`} asked.
          </li>
        )}
      </ol>
    </>
  )
}

interface Props {
  r: Respondent
  /** View only: the respondent's information without anything that changes it (Assign, Remove, edits). */
  readOnly?: boolean
  /** True when the detail is expanded into a centered modal. */
  asDialog: boolean
  /** True when the docked panel can be resized. */
  resizable: boolean
  width: number
  closeRef: Ref<HTMLButtonElement>
  prevId: string | null
  nextId: string | null
  onNavigate: (id: string) => void
  onWidthChange: (width: number) => void
  /** True when the panel is shown as a centered modal instead of the side panel. */
  expanded: boolean
  onToggleExpand: () => void
  onClose: () => void
  /** Asks to remove this respondent from the project. */
  onRemove: () => void
  /** Saves a change to this respondent (the same update the table's editable cells make). */
  onUpdate: (patch: Partial<Respondent>) => void
  /** Whether another respondent has this email. */
  emailTaken: (email: string) => boolean
  /** Opens the respondent's recorded tech check. */
  onOpenTechCheck: () => void
}

export function DetailPanel({
  r, readOnly = false, asDialog, resizable, width, closeRef, prevId, nextId, onNavigate, onWidthChange, expanded, onToggleExpand, onClose, onRemove, onUpdate, emailTaken, onOpenTechCheck,
}: Props) {
  const [assignOpen, setAssignOpen] = useState(false)
  // Kept while moving to the previous or next respondent, so screener answers can be read in a row
  const [tab, setTab] = useState<TabId>('details')
  const ids = useId()
  const assignItems = withInterviewSessions(
    ASSIGN_ITEMS,
    (session) => onUpdate({ interviews: r.interviews?.includes(session.id) ? [] : [session.id] }),
    r.interviews ?? [],
  )

  const onTabKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const i = TABS.findIndex((t) => t.id === tab)
    const next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length].id
    setTab(next)
    document.getElementById(`${ids}-tab-${next}`)?.focus()
  }

  return (
    <aside
      className="detail"
      aria-labelledby="detail-h"
      role={asDialog ? 'dialog' : undefined}
      aria-modal={asDialog || undefined}
    >
      {resizable && (
        <PanelResize label="Resize respondent panel" width={width} min={DETAIL_MIN_W} max={DETAIL_MAX_W} onWidthChange={onWidthChange} />
      )}

      <div className="detail-bar">
        <span className="detail-kind is-quiet">
          <Icon name="user" />
          Respondent
        </span>
        <span className="detail-bar-actions">
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Previous respondent" title="Previous respondent" disabled={!prevId} onClick={() => prevId && onNavigate(prevId)}>
            <Icon name="caretUp" />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Next respondent" title="Next respondent" disabled={!nextId} onClick={() => nextId && onNavigate(nextId)}>
            <Icon name="caretDown" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={expanded ? 'Collapse to side panel' : 'Expand to modal'}
            title={expanded ? 'Collapse to side panel' : 'Expand'}
            onClick={onToggleExpand}
          >
            <Icon name={expanded ? 'arrowsIn' : 'arrowsOut'} />
          </Button>
          <span className="bar-sep" aria-hidden="true" />
          <Button ref={closeRef} type="button" variant="ghost" size="icon-sm" aria-label="Close respondent detail" title="Close" onClick={onClose}>
            <Icon name="x" />
          </Button>
        </span>
      </div>

      <div className="detail-scroll">
        <header className="detail-head">
          <h2 id="detail-h">
            {readOnly ? r.name : (
              <PanelText
                key={r.id}
                label="Name"
                className="detail-name"
                textClassName="detail-name-text"
                value={r.name}
                rule={NAME_RULE}
                readOnly={false}
                onCommit={(name) => onUpdate({ name, initials: initialsFor(name) })}
              />
            )}
          </h2>
          {/* Same actions as the bulk actions and the row menu; Export and Remove are
              icon-only here. */}
          <span className="detail-actions">
            {!readOnly && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                data-menu-anchor="detail-assign"
                aria-haspopup="menu"
                aria-expanded={assignOpen}
                onClick={() => setAssignOpen((open) => !open)}
              >
                Assign
                <Icon name="caretDown" small />
              </button>
            )}
            <button type="button" className="btn btn-sm btn-outline btn-icon" aria-label="Export to CSV" title="Export to CSV">
              <Icon name="download" />
            </button>
            {!readOnly && (
              <button type="button" className="btn btn-sm btn-outline btn-danger btn-icon" aria-label="Remove from project" title="Remove from project" onClick={onRemove}>
                <Icon name="trash" />
              </button>
            )}
          </span>
        </header>

        {/* The name and actions stay above the tabs, so they work on both */}
        <div className="line-tabs detail-tabs" role="tablist" aria-label="Respondent information" onKeyDown={onTabKey}>
          {TABS.map((t) => (
            <button
              key={t.id}
              id={`${ids}-tab-${t.id}`}
              type="button"
              role="tab"
              className="line-tab"
              aria-selected={tab === t.id}
              aria-controls={`${ids}-panel`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div id={`${ids}-panel`} role="tabpanel" aria-labelledby={`${ids}-tab-${tab}`} className="detail-body">
          {tab === 'screener' ? (
            <ScreenerTab r={r} readOnly={readOnly} onQualificationChange={(next) => onUpdate({ qualification: next })} />
          ) : (
            <RespondentFields key={r.id} r={r} readOnly={readOnly} onUpdate={onUpdate} emailTaken={emailTaken} onOpenTechCheck={onOpenTechCheck} />
          )}
        </div>
      </div>

      {/* In the page's body: the modal's transform would otherwise trap the fixed menu inside it */}
      {assignOpen && !readOnly &&
        createPortal(
          <FloatingMenu
            anchorKey="detail-assign"
            label={`Assign ${r.name}`}
            align="start"
            width={200}
            items={assignItems}
            onClose={() => setAssignOpen(false)}
          />,
          document.body,
        )}
    </aside>
  )
}
