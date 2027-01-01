import type { ReactNode } from 'react'
import { Button, Card } from '@discuss-ds/ui'
import {
  INTERVIEW_ROLES,
  INTERVIEW_SESSIONS,
  SCREENER_NAMES,
  SEGMENTS,
  canEditContact,
  interviewSessions,
  limitPII,
  signedConsentForms,
  withYear,
  pastInterviews,
  respondentActivities,
  screenerNames,
  sourceLabel,
  type Respondent,
  type RespondentActivity,
  type SignedConsentForm,
} from '@data/respondents'
import { allTimezones, timezoneDescription, timezoneInfo, timezoneSearchText } from '@data/timezones'
import { CUSTOM_VALUE_MAX, type CustomColumnDef } from '../table/customColumns'
import { QUALIFICATIONS, qualification, type Qualification } from '../table/qualification'
import { PHONE_RULE, SEGMENT_SEARCH_FROM, emailRule } from '../table/respondentsTable'
import { useStoredState } from '../hooks/useStoredState'
import { routeHash } from '../study/router'
import { PROJECTS, isProject } from './AppHeader'
import { downloadConsentPdf } from './consentPdf'
import { Icon } from './Icon'
import { PanelOptions, PanelRow, PanelText, PanelValue } from './PanelField'
import { StatusTag, Tag } from './Tag'

interface ProfileProps {
  r: Respondent
  hasSegments: boolean
  customColumns: readonly CustomColumnDef[]
  readOnly: boolean
  onUpdate: (patch: Partial<Respondent>) => void
  /** Whether another respondent has this email. */
  emailTaken: (email: string) => boolean
}

interface StudiesProps {
  r: Respondent
  readOnly: boolean
  /** Whether the user can open answers and recordings: in the product it's a separate permission from seeing respondents. */
  canOpenResults: boolean
  onUpdate: (patch: Partial<Respondent>) => void
  onOpenTechCheck: () => void
  onRemind: (activity: RespondentActivity) => void
}

/** Screeners and segments are tags, as in the table, and so are statuses; any other value is plain text. */
const text = (value: string) => <span className="pf-text">{value}</span>
const tags = (values: readonly string[]) => <span className="pf-tags">{values.map((v) => <Tag key={v}>{v}</Tag>)}</span>

/** A titled group, in a card. Always open: the groups are short, and people read across them. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <Card padding="md" className="pf-card">
        <h3>{title}</h3>
        {children}
      </Card>
    </section>
  )
}

/*
 * The panel's content, one component per tab, each name above its value. What the table edits is
 * edited here too, in the same way; the rest is plain text in both.
 */

/** Profile tab: who the respondent is and how they were recruited. */
export function ProfileFields({ r, hasSegments, customColumns, readOnly, onUpdate, emailTaken }: ProfileProps) {
  const contactLocked = !canEditContact(r)
  const lockedText = r.src === 'rio' ? 'Not shared' : 'Hidden'
  const lockedNote = r.src === 'rio' ? 'Respondent.io shares no contact info for this recruit.' : 'Limit Access to PII is on for your role.'
  const screeners = screenerNames(r)
  const result = qualification(r)
  const tz = r.timezone ? timezoneInfo(r.timezone) : undefined

  return (
    <div className="pf">
      <Group title="Contact">
        <dl>
          <PanelRow label="Email">
            {contactLocked ? <PanelValue empty title={lockedNote}>{lockedText}</PanelValue> : (
              <PanelText label="Email" value={r.email ?? ''} rule={emailRule(emailTaken)} readOnly={readOnly} onCommit={(v) => onUpdate({ email: v || undefined })} />
            )}
          </PanelRow>
          <PanelRow label="Phone">
            {contactLocked ? <PanelValue empty title={lockedNote}>{lockedText}</PanelValue> : (
              <PanelText label="Phone" value={r.phone ?? ''} rule={PHONE_RULE} readOnly={readOnly} onCommit={(v) => onUpdate({ phone: v || undefined })} />
            )}
          </PanelRow>
          <PanelRow label="Timezone">
            <PanelOptions
              label="Timezone"
              anchorKey="panel:timezone"
              value={tz ? [tz.id] : []}
              options={allTimezones}
              describe={timezoneDescription}
              search={{ label: 'Search timezones', text: timezoneSearchText }}
              emptyLabel="Not set"
              readOnly={readOnly}
              onCommit={([id]) => onUpdate({ timezone: id })}
            >
              {tz && <span className="pf-text">{tz.id} <span className="pf-sub">{tz.offsetLabel}</span></span>}
            </PanelOptions>
          </PanelRow>
        </dl>
      </Group>

      <Group title="Recruitment">
        <dl>
          <PanelRow label="Source"><PanelValue>{sourceLabel(r)}</PanelValue></PanelRow>
          <PanelRow label="Screener">
            <PanelOptions
              label="Screener"
              anchorKey="panel:screener"
              value={screeners}
              options={SCREENER_NAMES}
              multi
              readOnly={readOnly}
              onCommit={(next) => onUpdate({ screeners: next })}
            >
              {tags(screeners)}
            </PanelOptions>
          </PanelRow>
          <PanelRow label="Qualification">
            <PanelOptions
              label="Qualification"
              anchorKey="panel:qualification"
              value={result ? [result] : []}
              options={QUALIFICATIONS}
              readOnly={readOnly}
              onCommit={([v]) => v && onUpdate({ qualification: v as Qualification })}
            >
              {result && <span className="pf-tags"><Tag variant={result === 'Qualified' ? 'ok' : 'danger'}>{result}</Tag></span>}
            </PanelOptions>
          </PanelRow>
          <PanelRow label="Prior participation"><PanelValue>{r.prior}</PanelValue></PanelRow>
        </dl>
      </Group>

      {hasSegments && (
        <Group title="Segments">
          <dl>
            {SEGMENTS.map((s) => {
              const values = r.segments[s.key] ?? []
              return (
                <PanelRow key={s.key} label={s.label}>
                  <PanelOptions
                    label={s.label}
                    anchorKey={`panel:segment-${s.key}`}
                    value={values}
                    options={s.options}
                    search={s.options.length > SEGMENT_SEARCH_FROM ? { label: `Search ${s.label}` } : undefined}
                    multi={s.multi}
                    emptyLabel={s.multi ? undefined : 'Not set'}
                    readOnly={readOnly}
                    onCommit={(next) => onUpdate({ segments: { ...r.segments, [s.key]: next.filter(Boolean) } })}
                  >
                    {tags(values)}
                  </PanelOptions>
                </PanelRow>
              )
            })}
          </dl>
        </Group>
      )}

      {customColumns.length > 0 && (
        <Group title="Custom columns">
          <dl>
            {customColumns.map((c) => (
              <PanelRow key={c.id} label={c.label}>
                {c.pii && limitPII ? <PanelValue empty>Hidden</PanelValue> : (
                  <PanelText
                    label={c.label}
                    value={r.custom?.[c.id] ?? ''}
                    rule={{ label: c.label, max: CUSTOM_VALUE_MAX }}
                    wraps
                    readOnly={readOnly}
                    onCommit={(v) => onUpdate({ custom: { ...r.custom, [c.id]: v } })}
                  />
                )}
              </PanelRow>
            ))}
          </dl>
        </Group>
      )}
    </div>
  )
}

/**
 * An item's name. `opens`: what it opens in a new tab, when there is something to open and the user can
 * ("answers", "recording"). Those pages aren't built in the prototype, so it does nothing here.
 */
function StudyName({ name, opens }: { name: string; opens?: string }) {
  if (!opens) return <span className="pf-list-name">{name}</span>
  return (
    <button type="button" className="pf-list-name" aria-label={`${name}, open ${opens} (opens in a new tab)`}>
      <span>{name}</span>
      <Icon name="arrowSquareOut" small />
    </button>
  )
}

/** An activity: its name opens this respondent's answers once there are any; before that, they can be reminded. */
function ActivityItem({ activity: a, canOpen, canRemind, onRemind }: { activity: RespondentActivity; canOpen: boolean; canRemind: boolean; onRemind: () => void }) {
  const answered = a.status !== 'Sent' && a.progress !== 0
  const name = a.ai ? `${a.name} (AI interview)` : a.name
  return (
    <li>
      <div className="pf-list-main">
        <StudyName name={name} opens={answered && canOpen ? 'answers' : undefined} />
        <span className="pf-list-note pf-list-status">
          {answered && a.status !== 'Redo requested' ? `Last answer ${withYear(a.date)}` : withYear(a.date)}
          {a.status === 'In progress' ? <StatusTag status={`${a.progress}% done`} variant="mid" /> : <StatusTag status={a.status} />}
          {!answered && canRemind && <button type="button" className="pf-open" aria-label={`Send reminder, ${name}`} onClick={onRemind}>Send reminder</button>}
        </span>
      </div>
    </li>
  )
}

/** Studies tab: the upcoming interview (one at most), the past ones, the tech check and the async activities. */
export function StudiesFields({ r, readOnly, canOpenResults, onUpdate, onOpenTechCheck, onRemind }: StudiesProps) {
  const session = interviewSessions(r)[0]
  const past = pastInterviews(r)
  const activities = respondentActivities(r)
  // "—" is a respondent who was never sent one
  const tech = r.tech === '—' ? 'Not sent' : r.tech

  return (
    <div className="pf">
      <Group title="Upcoming Interviews">
        <dl>
          <PanelRow label="Interview">
            <PanelOptions
              label="Interview"
              anchorKey="panel:interview"
              value={session ? [session.name] : []}
              options={INTERVIEW_SESSIONS.map((s) => s.name)}
              describe={(name) => {
                const s = INTERVIEW_SESSIONS.find((x) => x.name === name)
                return s ? `${withYear(s.when)} · ID ${s.id}` : ''
              }}
              fitOptions
              emptyLabel="Not set"
              readOnly={readOnly}
              onCommit={([next]) => onUpdate({ interviews: INTERVIEW_SESSIONS.filter((s) => s.name === next).map((s) => s.id) })}
            >
              {session && text(session.name)}
            </PanelOptions>
          </PanelRow>
          {/* The rest is about that interview, so it only shows once there is one */}
          {session && (
            <>
              <PanelRow label="Date"><PanelValue>{withYear(session.when)}</PanelValue></PanelRow>
              <PanelRow label="Role">
                <PanelOptions
                  label="Role"
                  anchorKey="panel:role"
                  value={r.role ? [r.role] : []}
                  options={INTERVIEW_ROLES}
                  emptyLabel="Not set"
                  readOnly={readOnly}
                  onCommit={([v]) => onUpdate({ role: v as Respondent['role'] })}
                >
                  {r.role && text(r.role)}
                </PanelOptions>
              </PanelRow>
              <PanelRow label="Invite">
                <PanelValue>
                  {r.invite?.status === 'Sent' && withYear(r.invite.sentOn)}
                  <StatusTag status={r.invite?.status ?? 'Not sent'} />
                </PanelValue>
              </PanelRow>
            </>
          )}
        </dl>
      </Group>

      {/* Left out when empty: the record can miss an interview, so it can't say there was none */}
      {past.length > 0 && (
        <Group title="Past Interviews">
          <ul className="pf-list">
            {past.map((i) => (
              <li key={i.id}>
                <div className="pf-list-main">
                  <StudyName name={i.name} opens={i.recording && canOpenResults ? 'recording' : undefined} />
                  <span className="pf-list-note">{withYear(i.joinedAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        </Group>
      )}

      {/* One per respondent, not per interview: it can come from a past one or be for the upcoming one */}
      {(session || r.tech !== '—') && (
        <Group title="Tech Check">
          <dl>
            <PanelRow label="Status">
              <PanelValue>
                {/* A check can be from an earlier interview, so its date tells whether it's recent */}
                {r.techOn && <span className="pf-list-note">{withYear(r.techOn)}</span>}
                <StatusTag status={tech} />
                {tech === 'Completed' && <button type="button" className="pf-open" aria-label="View tech check" onClick={onOpenTechCheck}>View</button>}
              </PanelValue>
            </PanelRow>
          </dl>
        </Group>
      )}

      <Group title="Async Activities">
        {activities.length > 0 ? (
          <ul className="pf-list">
            {activities.map((a) => (
              <ActivityItem key={a.name} activity={a} canOpen={canOpenResults} canRemind={!readOnly} onRemind={() => onRemind(a)} />
            ))}
          </ul>
        ) : (
          <p className="pf-none">No activities sent</p>
        )}
      </Group>
    </div>
  )
}

/** A form's name for screen readers, told apart by its interview when it has one. */
const consentLabel = (f: SignedConsentForm) => (f.interview ? `${f.name}, ${f.interview}` : f.name)

/** The form's name opens the signed form in a new browser tab. */
function ConsentName({ respondentId, form: f }: { respondentId: string; form: SignedConsentForm }) {
  return (
    <a
      className="pf-list-name"
      href={routeHash({ name: 'consent', respondent: respondentId, form: f.id })}
      target="_blank"
      rel="noopener"
      aria-label={`${consentLabel(f)} (opens in a new tab)`}
    >
      {f.name}
      <Icon name="arrowSquareOut" small />
    </a>
  )
}

/** Saves the signed form as a PDF. */
function ConsentDownload({ r, form: f }: { r: Respondent; form: SignedConsentForm }) {
  const [project] = useStoredState('respondent-hub:drawer-2:project', PROJECTS[0], isProject)
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={`Download ${consentLabel(f)}`}
      title="Download PDF"
      onClick={() => downloadConsentPdf(r, f, project)}
    >
      <Icon name="download" />
    </Button>
  )
}

/** Consent tab: the forms the respondent signed, for the whole project or for one interview. */
export function ConsentFields({ r }: { r: Respondent }) {
  const forms = signedConsentForms(r)

  return (
    <div className="pf">
      <Group title="Consent Forms">
        {forms.length > 0 ? (
          <ul className="pf-list">
            {forms.map((f) => (
              <li key={f.id}>
                <div className="pf-list-main">
                  <ConsentName respondentId={r.id} form={f} />
                  {f.interview && <span className="pf-list-note">Interview: {f.interview}</span>}
                  <span className="pf-list-note">Signed on {f.signedOn}</span>
                </div>
                <ConsentDownload r={r} form={f} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="pf-none">No signed forms</p>
        )}
      </Group>
    </div>
  )
}
