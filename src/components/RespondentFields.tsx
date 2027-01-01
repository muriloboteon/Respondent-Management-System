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
  respondentInterviews,
  screenerNames,
  selfCaptures,
  sourceLabel,
  type Respondent,
  type SignedConsentForm,
  type RespondentInterview,
} from '@data/respondents'
import { allTimezones, timezoneDescription, timezoneInfo, timezoneSearchText } from '@data/timezones'
import { CUSTOM_VALUE_MAX, type CustomColumnDef } from '../table/customColumns'
import { QUALIFICATIONS, qualification, type Qualification } from '../table/qualification'
import { PHONE_RULE, SEGMENT_SEARCH_FROM, emailRule } from '../table/respondentsTable'
import { routeHash } from '../study/router'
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
  onUpdate: (patch: Partial<Respondent>) => void
  onOpenTechCheck: () => void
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

/** An interview's date and tech check, which come from the product and aren't edited. */
function InterviewResults({ interview: i, onOpenTechCheck }: { interview: RespondentInterview; onOpenTechCheck: () => void }) {
  return (
    <>
      <PanelRow label="Date">
        <PanelValue>{withYear(i.when)}<StatusTag status={i.status} /></PanelValue>
      </PanelRow>
      <PanelRow label="Tech check">
        <PanelValue>
          <StatusTag status={i.tech} />
          {i.tech === 'Completed' && <button type="button" className="pf-open" aria-label={`View tech check, ${i.name}`} onClick={onOpenTechCheck}>View</button>}
        </PanelValue>
      </PanelRow>
    </>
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

/** Studies tab: the interviews and async activities the respondent takes part in. */
export function StudiesFields({ r, readOnly, onUpdate, onOpenTechCheck }: StudiesProps) {
  const session = interviewSessions(r)[0]
  const all = respondentInterviews(r)
  const upcoming = all.find((i) => i.status === 'Scheduled')
  const past = all.filter((i) => i.status === 'Completed')
  const interviewLabel = past.length ? 'Next interview' : 'Interview'
  const activities = selfCaptures(r)

  return (
    <div className="pf">
      <Group title="Interviews">
        <dl>
          <PanelRow label={interviewLabel}>
            <PanelOptions
              label={interviewLabel}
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
          {upcoming && <InterviewResults interview={upcoming} onOpenTechCheck={onOpenTechCheck} />}
        </dl>
        {past.map((i) => (
          <dl key={i.id} className="pf-past">
            <PanelRow label="Past interview"><PanelValue>{i.name}</PanelValue></PanelRow>
            <InterviewResults interview={i} onOpenTechCheck={onOpenTechCheck} />
          </dl>
        ))}
      </Group>

      <Group title="Async Activities">
        {activities.length > 0 ? (
          <dl>
            {activities.map((a) => (
              <PanelRow key={a.activity} label={a.activity}>
                <PanelValue>{withYear(a.completedOn)}<StatusTag status="Completed" /></PanelValue>
              </PanelRow>
            ))}
          </dl>
        ) : (
          <p className="pf-none">No activities completed</p>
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
      className="consent-name"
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

/** Saves the signed form as a PDF (does nothing in the prototype, as Export to CSV). */
function ConsentDownload({ form: f }: { form: SignedConsentForm }) {
  return (
    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Download ${consentLabel(f)}`} title="Download PDF">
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
          <ul className="consent-list">
            {forms.map((f) => (
              <li key={f.id}>
                <div className="consent-main">
                  <ConsentName respondentId={r.id} form={f} />
                  {f.interview && <span className="consent-scope">Interview: {f.interview}</span>}
                  <span className="consent-scope">Signed on {f.signedOn}</span>
                </div>
                <ConsentDownload form={f} />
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
