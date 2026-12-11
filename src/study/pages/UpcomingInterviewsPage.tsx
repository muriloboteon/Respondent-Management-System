import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Button } from '@discuss-ds/ui'
import {
  UPCOMING_INTERVIEWS,
  type InterviewRespondent,
  type TechCheckStatus,
  type UpcomingInterview,
} from '@data/upcomingInterviews'
import { Icon } from '../../components/Icon'
import accountCircle from '../../assets/interviews/account-circle.svg'
import addCircle from '../../assets/interviews/add-circle.svg'
import arrowDropDownSm from '../../assets/interviews/arrow-drop-down-sm.svg'
import arrowDropDown from '../../assets/interviews/arrow-drop-down.svg'
import arrowUpward from '../../assets/interviews/arrow-upward.svg'
import checkEllipse from '../../assets/interviews/check-ellipse.svg'
import check from '../../assets/interviews/check.svg'
import computerCheck from '../../assets/interviews/computer-check.svg'
import computer from '../../assets/interviews/computer.svg'
import devices from '../../assets/interviews/devices.svg'
import flagBr from '../../assets/interviews/flag-br.svg'
import formIcon from '../../assets/interviews/form.svg'
import insertInvitation from '../../assets/interviews/insert-invitation.svg'
import inviteIcon from '../../assets/interviews/invite.svg'
import mail from '../../assets/interviews/mail.svg'
import reschedule from '../../assets/interviews/reschedule.svg'
import selfCaptures from '../../assets/interviews/self-captures.svg'
import video from '../../assets/interviews/video.svg'

/**
 * Fielding › Upcoming Interviews: a copy of today's Respondent hub interview table (Figma
 * "Unique Respondent links", node 18:2243), with the design system's buttons and colours.
 * UI only for now: nothing on the page does anything yet.
 */
export function UpcomingInterviewsPage() {
  const [sort, setSort] = useState<Sort>({ key: 'datetime', dir: 'asc' })
  const interviews = useMemo(() => sortInterviews(UPCOMING_INTERVIEWS, sort), [sort])
  // As in production: a new column sorts ascending, the active one flips its direction
  const sortBy = (key: SortKey) =>
    setSort((prev) => ({ key, dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc' }))
  const sortTh = (key: SortKey, label: string) => <SortTh label={label} column={key} sort={sort} onSort={sortBy} />

  return (
    <div className="page-frame is-full">
      <header className="page-head">
        <h1 id="page-title" tabIndex={-1}>Upcoming Interviews</h1>
      </header>

      <p className="ui-preview-alert">
        <Icon name="warningCircleFill" />
        <span><strong>UI preview.</strong> Nothing here works yet, and the data isn't connected to Respondents.</span>
      </p>

      <div className="ui-toolbar">
        <Button variant="ghost" className="ui-notify">
          Notify
          <MaskIcon src={mail} size={20} />
          &amp; Invite
          <MaskIcon src={insertInvitation} size={20} />
          <MaskIcon src={arrowDropDown} size={22} />
        </Button>
        <Button className="ui-export">Export Data</Button>
      </div>

      <div className="ui-scroll">
        <table className="ui-table">
          <colgroup>
            {COLUMN_WIDTHS.map((w, i) => <col key={i} style={{ width: w }} />)}
          </colgroup>
          <thead>
            <tr>
              <th><span className="sr-only">Number</span></th>
              <th>Interview</th>
              {sortTh('datetime', 'Date & Time')}
              {sortTh('type', 'Type')}
              <th className="is-center">Devices Allowed</th>
              {sortTh('recruiter', 'Recruiter')}
              {sortTh('country', 'Country')}
              <th>Notes</th>
              <th>Session Links</th>
              <RespondentTh>Respondent Link</RespondentTh>
              <RespondentTh>Name</RespondentTh>
              <RespondentTh>Role</RespondentTh>
              <RespondentTh icon={<TechCheckIcon />}>Tech Check Link</RespondentTh>
              <RespondentTh icon={<TechCheckIcon />}>Tech Check Status</RespondentTh>
              <RespondentTh icon={<img src={formIcon} alt="" width={20} height={17.857} />}>Form Status</RespondentTh>
              <RespondentTh icon={<MaskIcon src={selfCaptures} size={20} className="is-accent" />}>Self Captures</RespondentTh>
              <RespondentTh icon={<img src={inviteIcon} alt="" width={20} height={17.857} />}>Invite Status</RespondentTh>
              <RespondentTh>Email</RespondentTh>
              <RespondentTh>Phone</RespondentTh>
            </tr>
          </thead>
          <tbody>
            {interviews.map((iv, i) => (
              <tr key={iv.id}>
                <td className="is-center ui-count">{i + 1}</td>
                <td>
                  <div className="ui-interview">
                    <span className="ui-interview-name">{iv.name}</span>
                    <span className="ui-interview-id">ID {iv.id}</span>
                  </div>
                </td>
                <td>
                  <span className="ui-when">
                    {iv.rescheduled && <img src={reschedule} alt="Rescheduled" width={20} height={20} />}
                    {iv.when}
                  </span>
                </td>
                <td className="ui-muted">{iv.type}</td>
                <td className="is-center">
                  <span className="ui-devices">
                    <img src={devices} alt="" width={23.7694} height={14} />
                    {iv.devices}
                  </span>
                </td>
                <td>
                  <button type="button" className="ui-recruiter">
                    <MaskIcon src={addCircle} size={20} className="is-accent" />
                    {iv.recruiter ?? 'Select Recruiter'}
                  </button>
                </td>
                <td className="is-center">
                  <img src={flagBr} alt={COUNTRY_NAMES[iv.country]} width={20} height={15} className="ui-flag" />
                </td>
                <td className="ui-muted ui-notes">{iv.notes}</td>
                <td>
                  <button type="button" className="ui-copy-by-role">
                    Copy Link by Role
                    <MaskIcon src={arrowDropDownSm} size={[10, 5]} />
                  </button>
                </td>
                <Stack rs={iv.respondents} cell={() => <button type="button" className="ui-copy">Copy Link</button>} />
                <Stack rs={iv.respondents} cell={(r) => <span className="ui-name">{r.name}</span>} />
                <Stack rs={iv.respondents} cell={(r) => <span className="ui-muted">{r.role === 'Main' ? 'Main' : '[ backup ]'}</span>} />
                <Stack rs={iv.respondents} cell={() => <button type="button" className="ui-copy">Copy Link</button>} />
                <Stack rs={iv.respondents} cell={(r) => <TechCheck status={r.techCheck} />} />
                <Stack rs={iv.respondents} cell={(r) => <span className="ui-faint is-italic">{r.form}</span>} />
                <Stack
                  rs={iv.respondents}
                  cell={(r) => r.selfCaptures && <MaskIcon src={selfCaptures} size={24} className="is-accent" label="Self captures" />}
                />
                <Stack rs={iv.respondents} cell={(r) => <span className="ui-muted">{r.invite}</span>} />
                <Stack rs={iv.respondents} cell={(r) => <span className="ui-ellipsis">{r.email}</span>} />
                <Stack rs={iv.respondents} cell={(r) => r.phone} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ui-footer">
        <Button>Schedule Interviews</Button>
      </div>
    </div>
  )
}

/** Column widths from the Figma table, in column order. Notes isn't in Figma (production has it). */
const COLUMN_WIDTHS = [54, 121, 185, 147, 177, 214, 102, 180, 211, 191, 96, 102, 261, 276, 220, 175, 196, 199, 139]

const COUNTRY_NAMES: Record<UpcomingInterview['country'], string> = { BR: 'Brazil' }

/** The columns production lets you sort by. */
type SortKey = 'datetime' | 'type' | 'recruiter' | 'country'
type Sort = { key: SortKey; dir: 'asc' | 'desc' }

const SORT_VALUE: Record<SortKey, (iv: UpcomingInterview) => string> = {
  datetime: (iv) => iv.startsAt,
  type: (iv) => iv.type,
  // No recruiter yet sorts after the named ones
  recruiter: (iv) => iv.recruiter ?? '￿',
  country: (iv) => COUNTRY_NAMES[iv.country],
}

/** Stable: interviews with the same value keep their order. */
function sortInterviews(list: readonly UpcomingInterview[], { key, dir }: Sort) {
  const value = SORT_VALUE[key]
  const sign = dir === 'asc' ? 1 : -1
  return [...list].sort((a, b) => sign * value(a).localeCompare(value(b)))
}

/**
 * A sortable header (production's MUI TableSortLabel): the arrow shows only on the sorted column,
 * at half strength on hover elsewhere, and turns over when the direction flips.
 */
function SortTh({ label, column, sort, onSort }: { label: string; column: SortKey; sort: Sort; onSort: (key: SortKey) => void }) {
  const active = sort.key === column
  return (
    <th aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button
        type="button"
        className={['ui-th ui-sort-btn', active && 'is-active', active && sort.dir === 'desc' && 'is-desc'].filter(Boolean).join(' ')}
        aria-label={`Sort by ${label}`}
        onClick={() => onSort(column)}
      >
        {label}
        <span className="ui-sort"><MaskIcon src={arrowUpward} size={16} /></span>
      </button>
    </th>
  )
}

/** A single-colour icon painted in the text colour (currentColor), so it takes the design system's colours. */
function MaskIcon({ src, size, className, label }: { src: string; size: number | [number, number]; className?: string; label?: string }) {
  const [w, h] = typeof size === 'number' ? [size, size] : size
  return (
    <span
      className={['ui-mask', className].filter(Boolean).join(' ')}
      style={{ '--icon': `url("${src}")`, width: w, height: h } as CSSProperties}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  )
}

/** A respondent column's header: the participant icon, then the column's own icon (if any). */
function RespondentTh({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <th>
      <span className="ui-th">
        <MaskIcon src={accountCircle} size={15} className="ui-th-person" />
        {icon}
        {children}
      </span>
    </th>
  )
}

/** The tech check icon: a computer with a check mark. */
function TechCheckIcon() {
  return (
    <span className="ui-tc-icon" aria-hidden="true">
      <img src={computer} alt="" width={18.4} height={17.8571} />
      <img src={computerCheck} alt="" width={7.99989} height={7.76386} className="ui-tc-icon-check" />
    </span>
  )
}

/** One line per respondent of the interview, so a respondent's values line up across the columns. */
function Stack({ rs, cell }: { rs: InterviewRespondent[]; cell: (r: InterviewRespondent) => ReactNode }) {
  return (
    <td>
      <div className="ui-stack">
        {rs.map((r) => <div key={r.email} className="ui-line">{cell(r)}</div>)}
      </div>
    </td>
  )
}

function TechCheck({ status }: { status: TechCheckStatus }) {
  if (status === 'Not Sent') return <span className="ui-faint is-italic">Not Sent</span>
  if (status !== 'Good!') return <span className="ui-faint">{status}</span>
  return (
    <span className="ui-tc-good">
      <img src={video} alt="Video" width={23} height={23} />
      <span className="ui-check" aria-hidden="true">
        <img src={checkEllipse} alt="" width={15} height={15} />
        <MaskIcon src={check} size={[10.3471, 8.32919]} className="ui-check-mark" />
      </span>
      <span className="ui-muted">Good!</span>
    </span>
  )
}
