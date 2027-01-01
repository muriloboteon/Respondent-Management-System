import { timezoneInfo } from './timezones'

export type MethodStatus = { s: string; sub: string }
export type Source = 'rio' | 'member'
export type InterviewRole = 'Main' | 'Backup'

export interface InterviewSession {
  id: number
  name: string
  /** Display date and time, in the same form as the live session status. */
  when: string
}

/** Live interview sessions of the project, offered in the "Assign to Interview" column. */
export const INTERVIEW_SESSIONS: readonly InterviewSession[] = [
  { id: 2101, name: 'US shoppers · Session 1', when: 'Oct 23, 15:30' },
  { id: 2102, name: 'US shoppers · Session 2', when: 'Oct 24, 10:00' },
  { id: 2103, name: 'US shoppers · Session 3', when: 'Oct 25, 14:00' },
  { id: 2104, name: 'UK shoppers · Session 1', when: 'Oct 27, 11:00' },
  { id: 2105, name: 'UK shoppers · Session 2', when: 'Oct 28, 09:30' },
  { id: 2106, name: 'US shoppers · Session 4', when: 'Nov 3, 13:00' },
]

export const INTERVIEW_ROLES: readonly InterviewRole[] = ['Main', 'Backup']

/** The interview session a respondent is assigned to, as a list of one, or empty. */
export function interviewSessions(r: Respondent): InterviewSession[] {
  return INTERVIEW_SESSIONS.filter((s) => r.interviews?.includes(s.id))
}

export interface Respondent {
  id: string
  pid: string
  name: string
  src: Source
  email?: string
  phone?: string
  rio?: string
  /** Values per segment (see SEGMENTS); a missing or empty list means not set. */
  segments: SegmentValues
  /** Values of the columns people added to the table, by column id (see table/customColumns). */
  custom?: Record<string, string>
  /** IANA ID, e.g. "America/New_York" (see data/timezones). Unset when unknown. */
  timezone?: string
  /** Names of the screeners the respondent took (see SCREENER_NAMES), one or more; missing or empty when none. */
  screeners?: string[]
  /** ID of the live interview session the respondent is assigned to (see INTERVIEW_SESSIONS), one at most; missing or empty when none. */
  interviews?: number[]
  /** The invite to that session. Changing the session clears it. */
  invite?: InterviewInvite
  /** Role in the live interview; can be set before a session is assigned. */
  role?: InterviewRole
  /** Set by a prototype state (see prototype/studiesStates); otherwise they come from the sample, in pastInterviews and respondentActivities. */
  pastInterviews?: PastInterview[]
  activities?: RespondentActivity[]
  ai: MethodStatus
  live: MethodStatus
  /** Display status for each column, derived from the raw record. */
  tech: string
  /** Display date of the last tech check attempt; unset when there was none. */
  techOn?: string
  consent: string
  liveDoc: string
  prior: 'Yes' | 'No'
  fav: boolean
  /** ISO dates (YYYY-MM-DD). Sample data is anchored to TODAY. */
  addedOn: string
  /** Added in the table (typed or pasted): no screener taken, so Qualification starts blank. */
  noScreener?: boolean
  lastActivity?: string
  avatarClass: string
  initials: string
}

export function M(s: string, sub = ''): MethodStatus {
  return { s, sub }
}

/* ---------- Segments (created on the Segments page) ---------- */

export type SegmentKey = 'gender' | 'country' | 'age' | 'reason'
export type SegmentValues = Partial<Record<SegmentKey, string[]>>

export interface SegmentDef {
  key: SegmentKey
  label: string
  /** Optional short name for tight spots (e.g. the detail panel); the full label stays the tooltip. */
  shortLabel?: string
  type: 'Demographic' | 'Behavioral'
  options: readonly string[]
  /** Respondents can be in more than one of the segment's values. */
  multi?: boolean
  /** Default column width. */
  size: number
}

/** The project's segments and their values, in table order. */
export const SEGMENTS: readonly SegmentDef[] = [
  { key: 'gender', label: 'Gender', type: 'Demographic', options: ['Female', 'Male', 'Non-binary', 'Other'], size: 130 },
  {
    key: 'country',
    label: 'Country',
    type: 'Demographic',
    options: [
      'Argentina', 'Austria', 'Belgium', 'Bolivia', 'Brazil', 'Canada', 'Chile', 'China', 'Colombia', 'Costa Rica',
      'Dominican Republic', 'Ecuador', 'El Salvador', 'France', 'Germany', 'Guatemala', 'Honduras', 'Italy', 'Mexico',
      'Mozambique', 'Netherlands', 'Nigeria', 'Panama', 'Paraguay', 'Peru', 'South Africa', 'South Korea', 'Tanzania',
      'Uganda', 'United Kingdom', 'United States of America', 'Uruguay', 'Zambia',
    ],
    size: 220,
  },
  { key: 'age', label: 'Respondent Age', type: 'Demographic', options: ['LDA–24', '25–34', '35–44', '45–54', '55+'], size: 150 },
  // Long header and values on purpose: shows how the table, filters and detail cope with long text.
  // Segment values are at most 50 characters, so these stay just under it.
  {
    key: 'reason',
    label: 'Main reason for choosing their usual beverage brand when shopping in a physical store',
    type: 'Behavioral',
    options: [
      'Price and promotions at the moment of purchase',
      'Taste built over years of regular consumption',
      'Recommendation from friends, family or colleagues',
      'Brand reputation, heritage and the image it shows',
      'Availability at the nearest store or corner shop',
      'Health reasons: lower alcohol or fewer calories',
      'Packaging, format or size that suits their routine',
      'Other',
    ],
    size: 300,
  },
]

export function segmentDef(key: SegmentKey): SegmentDef {
  return SEGMENTS.find((s) => s.key === key)!
}

/** Sample data: the gender is set by hand (it follows the names); the other segments are drawn at random. */
function seg(gender: string): SegmentValues {
  return { gender: gender ? [gender] : [] }
}

/** A small seeded random generator (mulberry32), so the random sample is the same on every load. */
function seededRandom(seed: string) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Share of sample segments left unset, so "Not set" shows up in the table and the filters. */
const SAMPLE_NOT_SET = 0.08

/**
 * Random values for every segment but Gender, seeded by the respondent's ID: one value each, one to
 * three for multi-value segments, some left unset.
 */
function sampleSegments(seed: string): SegmentValues {
  const rand = seededRandom(seed)
  const pick = (options: readonly string[]) => options[Math.floor(rand() * options.length)]
  const out: SegmentValues = {}
  for (const s of SEGMENTS) {
    if (s.key === 'gender') continue
    if (rand() < SAMPLE_NOT_SET) {
      out[s.key] = []
    } else if (s.multi) {
      const chosen = new Set<string>()
      const n = 1 + Math.floor(rand() * 3)
      while (chosen.size < n) chosen.add(pick(s.options))
      out[s.key] = s.options.filter((o) => chosen.has(o))
    } else {
      out[s.key] = [pick(s.options)]
    }
  }
  return out
}

export type RawRespondent =Omit<Respondent, 'liveDoc' | 'prior' | 'fav' | 'avatarClass' | 'initials'>

const raw: RawRespondent[] = [
  { id: 'r1', pid: 'R-1001', name: 'Sarah Kim', src: 'member', email: 'sarah.kim@example.com', phone: '+1 555 0101', segments: seg('Female'), ai: M('Completed', 'Oct 14'), live: M('Completed', 'Oct 16'), tech: 'Passed', consent: 'Signed', addedOn: '2026-09-02', lastActivity: '2026-10-16' },
  { id: 'r2', pid: 'R-1002', name: 'Sarah Mitchell', src: 'member', email: 'sarah.mitchell@example.co.uk', phone: '+44 20 5550 0102', segments: seg('Female'), ai: M('Not started', 'Assigned Oct 15'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-09-05', lastActivity: '2026-10-15' },
  { id: 'r3', pid: 'R-1003', name: 'Jessica Moore', src: 'rio', rio: 'RIO-7F3K21', segments: seg('Female'), ai: M('Partial', 'Stopped at question 6'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-09-08', lastActivity: '2026-10-11' },
  { id: 'r4', pid: 'R-1004', name: 'Jessica Turner', src: 'rio', rio: 'RIO-9A2M40', segments: seg('Female'), ai: M('Not assigned'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-09-08' },
  { id: 'r5', pid: 'R-1005', name: 'James Owens', src: 'member', email: 'james.owens@example.com', phone: '+1 555 0105', segments: seg('Male'), ai: M('Completed', 'Oct 13'), live: M('Scheduled', 'Oct 24, 10:00'), tech: 'Pending', consent: 'Not submitted', interviews: [2102], invite: { status: 'Confirmed', sentOn: 'Oct 14' }, role: 'Main', addedOn: '2026-10-03', lastActivity: '2026-10-13' },
  { id: 'r6', pid: 'R-1006', name: 'Priya Nair', src: 'member', email: 'priya.nair@example.co.uk', phone: '+44 20 5550 0106', segments: seg('Female'), ai: M('Completed', 'Oct 12'), live: M('Completed', 'Oct 15'), tech: 'Passed', consent: 'Signed', addedOn: '2026-09-12', lastActivity: '2026-10-15' },
  { id: 'r7', pid: 'R-1007', name: 'Lucas Reid', src: 'member', email: 'lucas.reid@example.co.uk', phone: '+44 20 5550 0107', segments: seg('Male'), ai: M('Not assigned'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-10-03', lastActivity: '2026-10-17' },
  { id: 'r8', pid: 'R-1008', name: 'Ana Costa', src: 'member', email: 'ana.costa@example.com', phone: '+1 555 0108', segments: seg('Female'), ai: M('Completed', 'Oct 15'), live: M('Not scheduled', 'Invited Oct 16'), tech: 'Pending', consent: 'Not submitted', interviews: [2102], invite: { status: 'Sent', sentOn: 'Oct 16' }, role: 'Backup', addedOn: '2026-09-15', lastActivity: '2026-10-16' },
  { id: 'r9', pid: 'R-1009', name: 'Tom Bennett', src: 'member', email: 'tom.bennett@example.co.uk', phone: '+44 20 5550 0109', segments: seg('Male'), ai: M('Partial', 'Stopped at question 3'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-09-18', lastActivity: '2026-10-13' },
  { id: 'r10', pid: 'R-1010', name: 'Mei Lin', src: 'member', email: 'mei.lin@example.com', phone: '+1 555 0110', segments: seg('Female'), ai: M('Not started', 'Assigned Oct 16'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-09-20', lastActivity: '2026-10-16' },
  { id: 'r11', pid: 'R-1011', name: 'Omar Shah', src: 'member', email: 'omar.shah@example.co.uk', phone: '+44 20 5550 0111', segments: seg('Male'), ai: M('Not assigned'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-10-03' },
  { id: 'r12', pid: 'R-1012', name: 'Grace Holloway', src: 'member', email: 'grace.holloway@example.com', phone: '+1 555 0112', segments: seg('Female'), ai: M('Completed', 'Oct 14'), live: M('Scheduled', 'Oct 25, 14:00'), tech: 'Passed', consent: 'Not submitted', interviews: [2103], invite: { status: 'Confirmed', sentOn: 'Oct 15' }, role: 'Main', addedOn: '2026-09-22', lastActivity: '2026-10-14' },
  { id: 'r13', pid: 'R-1013', name: 'Daniel Park', src: 'member', email: 'daniel.park@example.com', phone: '+1 555 0113', segments: seg('Male'), ai: M('Completed', 'Oct 11'), live: M('Completed', 'Oct 14'), tech: 'Passed', consent: 'Signed', addedOn: '2026-09-01', lastActivity: '2026-10-14' },
  { id: 'r14', pid: 'R-1014', name: 'Emily Walsh', src: 'member', email: 'emily.walsh@example.co.uk', phone: '+44 20 5550 0114', segments: seg('Female'), ai: M('Not started', 'Assigned Oct 17'), live: M('Scheduled', 'Oct 27, 11:00'), tech: 'Pending', consent: 'Not submitted', interviews: [2104], invite: { status: 'Sent', sentOn: 'Oct 18' }, role: 'Main', addedOn: '2026-09-25', lastActivity: '2026-10-18' },
  { id: 'r15', pid: 'R-1015', name: 'Carlos Mendoza', src: 'member', email: 'carlos.mendoza@example.com', phone: '+1 555 0115', segments: seg('Male'), ai: M('Not assigned'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-10-03' },
  { id: 'r16', pid: 'R-1016', name: 'Hannah Jensen', src: 'member', email: 'hannah.jensen@example.com', phone: '+1 555 0116', segments: seg('Female'), ai: M('Partial', 'Stopped at question 8'), live: M('Not scheduled', 'Invited Oct 18'), tech: 'Pending', consent: 'Not submitted', addedOn: '2026-09-10', lastActivity: '2026-10-18' },
  { id: 'r17', pid: 'R-1017', name: 'Oliver Thompson', src: 'member', email: 'oliver.thompson@example.co.uk', phone: '+44 20 5550 0117', segments: seg('Male'), ai: M('Completed', 'Oct 15'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-09-14', lastActivity: '2026-10-15' },
  { id: 'r18', pid: 'R-1018', name: 'Sofia Garcia', src: 'member', email: 'sofia.garcia@example.com', phone: '+1 555 0118', segments: seg('Female'), ai: M('Completed', 'Oct 13'), live: M('Completed', 'Oct 17'), tech: 'Passed', consent: 'Signed', addedOn: '2026-09-03', lastActivity: '2026-10-17' },
  { id: 'r19', pid: 'R-1019', name: 'Liam Fletcher', src: 'member', email: 'liam.fletcher@example.co.uk', phone: '+44 20 5550 0119', segments: seg('Non-binary'), ai: M('Not assigned'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-10-03', lastActivity: '2026-10-19' },
  { id: 'r20', pid: 'R-1020', name: 'Chloe Dubois', src: 'member', email: 'chloe.dubois@example.com', phone: '+1 555 0120', segments: seg('Female'), ai: M('Not started', 'Assigned Oct 14'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-10-08' },
  { id: 'r21', pid: 'R-1021', name: 'Noah Kowalski', src: 'member', email: 'noah.kowalski@example.com', phone: '+1 555 0121', segments: seg('Male'), ai: M('Completed', 'Oct 12'), live: M('Scheduled', 'Oct 23, 15:30'), tech: 'Passed', consent: 'Not submitted', interviews: [2101], invite: { status: 'Confirmed', sentOn: 'Oct 13' }, role: 'Main', addedOn: '2026-09-06', lastActivity: '2026-10-12' },
  { id: 'r22', pid: 'R-1022', name: 'Isabella Rossi', src: 'member', email: 'isabella.rossi@example.co.uk', phone: '+44 20 5550 0122', segments: seg('Female'), ai: M('Not started', 'Assigned Oct 16'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-09-19', lastActivity: '2026-10-16' },
  { id: 'r23', pid: 'R-1023', name: 'Ethan Brooks', src: 'member', email: 'ethan.brooks@example.com', phone: '+1 555 0123', segments: seg('Male'), ai: M('Not assigned'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-10-03', lastActivity: '2026-10-08' },
  { id: 'r24', pid: 'R-1024', name: 'Amelia Vaughan', src: 'member', email: 'amelia.vaughan@example.co.uk', phone: '+44 20 5550 0124', segments: seg('Female'), ai: M('Completed', 'Oct 14'), live: M('Completed', 'Oct 18'), tech: 'Passed', consent: 'Signed', addedOn: '2026-09-09', lastActivity: '2026-10-18' },
  { id: 'r25', pid: 'R-1025', name: 'Lucia Alvarez', src: 'member', email: 'lucia.alvarez@example.com', phone: '+1 555 0125', segments: seg('Female'), ai: M('Completed', 'Oct 13'), live: M('Not scheduled', 'Invited Oct 19'), tech: 'Pending', consent: 'Not submitted', interviews: [2103], invite: { status: 'Sent', sentOn: 'Oct 19' }, role: 'Backup', addedOn: '2026-09-27', lastActivity: '2026-10-19' },
  { id: 'r26', pid: 'R-1026', name: 'Benjamin Hart', src: 'member', email: 'benjamin.hart@example.com', phone: '+1 555 0126', segments: seg('Male'), ai: M('Not assigned'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-08-28', lastActivity: '2026-10-07' },
  { id: 'r27', pid: 'R-1027', name: 'Freya Nolan', src: 'member', email: 'freya.nolan@example.co.uk', phone: '+44 20 5550 0127', segments: seg('Other'), ai: M('Completed', 'Oct 17'), live: M('Scheduled', 'Oct 28, 09:30'), tech: 'Pending', consent: 'Not submitted', interviews: [2105], role: 'Main', addedOn: '2026-10-03', lastActivity: '2026-10-17' },
  { id: 'r28', pid: 'R-1028', name: 'Mateo Lopez', src: 'member', email: 'mateo.lopez@example.com', phone: '+1 555 0128', segments: seg('Male'), ai: M('Partial', 'Stopped at question 2'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-09-16', lastActivity: '2026-10-15' },
  { id: 'r29', pid: 'R-1029', name: 'Harriet Clarke', src: 'member', email: 'harriet.clarke@example.co.uk', phone: '+44 20 5550 0129', segments: seg('Female'), ai: M('Not assigned'), live: M('Not assigned'), tech: 'Not needed', consent: 'Not submitted', addedOn: '2026-10-12' },
  { id: 'r30', pid: 'R-1030', name: 'Victor Silva', src: 'member', email: 'victor.silva@example.com', phone: '+1 555 0130', segments: seg('Male'), ai: M('Completed', 'Oct 16'), live: M('Completed', 'Oct 20'), tech: 'Passed', consent: 'Signed', addedOn: '2026-09-04', lastActivity: '2026-10-20' },
]

/**
 * Respondents in the project: exactly the rows in the table, so every count on the page (metrics,
 * status bar, filter counts, views) is the real number of rows. With the total equal to the sample,
 * `projectCount` returns counts as they are.
 */
export const TOTAL_RESPONDENTS = raw.length

/** "Today" for the sample data, so relative date filters stay meaningful. */
export const TODAY = '2026-10-21'

/** Sample repeat respondents: the date of the earlier interview their email matched. */
const PRIOR_INTERVIEWS: Record<string, string> = { r6: 'June 29, 2026', r9: 'March 12, 2026' }

/** When a repeat respondent was interviewed before (matched by email), or undefined. */
export function priorInterviewDate(r: Respondent): string | undefined {
  return PRIOR_INTERVIEWS[r.id]
}

/** Sample data: when each respondent last tried the tech check, completed or not. */
const TECH_CHECKED_ON: Record<string, string> = {
  r1: 'Oct 8', r5: 'Oct 15', r6: 'Oct 7', r12: 'Oct 8', r13: 'Oct 8', r14: 'Oct 19', r16: 'Oct 18', r18: 'Sep 23',
  r21: 'Oct 14', r24: 'Oct 12', r25: 'Oct 20', r27: 'Oct 17', r30: 'Oct 13',
}

/** Derives the display statuses shown in the table from a raw record. */
export function enrichRespondent(r: RawRespondent, i: number): Respondent {
  const name = r.name
  const tech = r.tech === 'Passed' ? 'Completed' : r.tech === 'Pending' ? (r.id === 'r8' ? 'Not sent' : 'Attempted') : '—'
  return {
    ...r,
    name,
    tech,
    techOn: TECH_CHECKED_ON[r.id],
    consent: r.consent === 'Signed' ? 'Signed' : 'Not signed',
    liveDoc: r.live.s === 'Completed' ? 'Completed' : 'Not completed',
    prior: PRIOR_INTERVIEWS[r.id] ? 'Yes' : 'No',
    fav: r.src === 'rio',
    avatarClass: r.src === 'rio' ? 'av-panel' : `av-${i % 5}`,
    initials: initialsFor(name),
  }
}

/** The avatar's letters: the first letters of the first two words. */
export function initialsFor(name: string) {
  return name.split(' ').map((w) => w.charAt(0)).join('').replace('.', '').slice(0, 2).toUpperCase()
}

/** A sample date with its year, before the time if it has one: "Oct 23, 2026, 15:30". The sample is all in 2026. */
export const withYear = (when: string) => when.replace(/^([A-Z][a-z]{2} \d{1,2})/, '$1, 2026')

/** The invite to the assigned interview. Without one on record, it wasn't sent. */
export interface InterviewInvite {
  status: 'Sent' | 'Confirmed'
  /** Display date. */
  sentOn: string
}

/** An interview that already took place, and the respondent joined. */
export interface PastInterview {
  id: string
  name: string
  /** Display date and time they joined. */
  joinedAt: string
  /** Whether there is a recording to open. */
  recording: boolean
}

/** Sample data: who joined an interview before. It doesn't follow from their activities. */
const PAST_INTERVIEWS: Record<string, PastInterview[]> = {
  r1: [{ id: 'completed', name: 'US shoppers · Pilot', joinedAt: 'Oct 9, 10:02', recording: true }],
  r6: [{ id: 'completed', name: 'UK shoppers · Pilot', joinedAt: 'Oct 8, 14:01', recording: true }],
  r12: [{ id: 'completed', name: 'US shoppers · Pilot', joinedAt: 'Oct 9, 09:58', recording: true }],
  r13: [{ id: 'completed', name: 'US shoppers · Pilot', joinedAt: 'Oct 9, 10:04', recording: true }],
  r18: [
    { id: 'completed', name: 'US shoppers · Pilot', joinedAt: 'Oct 9, 10:00', recording: true },
    { id: 'concept', name: 'US shoppers · Concept test', joinedAt: 'Sep 24, 16:03', recording: false },
  ],
}

/**
 * The past interviews: the ones the respondent joined, newest first. The product keeps no history of assignments, only
 * of who entered the room, and links it to the respondent by email, phone or their own link. So the list
 * can miss an interview, and it says nothing about how each one went.
 */
export function pastInterviews(r: Respondent): PastInterview[] {
  return r.pastInterviews ?? PAST_INTERVIEWS[r.id] ?? []
}

/** A consent form the respondent signed. */
export interface SignedConsentForm {
  id: string
  name: string
  /** The interview it was signed for; unset when the signature counts for the whole project. */
  interview?: string
  /** Display date, always with the year: it is a record that gets read years later. */
  signedOn: string
}

/**
 * The consent forms the respondent signed. As in the product, a signature belongs to the respondent in
 * the project (signed once, and it follows them) or to one interview (signed for each). A form signed in
 * an async activity is kept on the respondent, with no record of the activity. Forms still to be signed
 * aren't here: the table's Consent form column says it, for the respondent's own forms only.
 * Sample data: the US interviews and the UK activity have a form of their own.
 */
export function signedConsentForms(r: Respondent): SignedConsentForm[] {
  const forms: SignedConsentForm[] = []
  if (r.consent === 'Signed') forms.push({ id: 'general', name: 'General consent', signedOn: withYear(r.live.sub) })
  for (const i of pastInterviews(r)) {
    if (i.name.startsWith('US')) forms.push({ id: `interview-${i.id}`, name: 'Recording consent', interview: i.name, signedOn: withYear(i.joinedAt.split(',')[0]) })
  }
  for (const a of selfCaptures(r)) {
    if (a.activity.startsWith('UK')) forms.push({ id: 'activity', name: 'Video use consent', signedOn: withYear(a.completedOn) })
  }
  return forms
}

export interface SelfCapture {
  activity: string
  /** Display date, in the same form as the method statuses. */
  completedOn: string
}

/**
 * Self Captures activities the respondent took part in, newest first. A self capture is only
 * listed once it is completed. Sample data: one activity per region, and an earlier pilot for
 * a repeat respondent.
 */
export function selfCaptures(r: Respondent): SelfCapture[] {
  if (r.liveDoc !== 'Completed') return []
  const current = { activity: r.phone?.startsWith('+44') ? 'UK Activity' : 'USA Activity', completedOn: r.live.sub }
  return r.prior === 'Yes' ? [current, { activity: 'Pilot Activity', completedOn: 'Sep 22' }] : [current]
}

/** An async activity the respondent was sent, started or finished. */
export interface RespondentActivity {
  name: string
  /** Led by an AI interviewer. */
  ai?: boolean
  status: 'Sent' | 'In progress' | 'Redo requested' | 'Done'
  /** Share of the tasks answered, in percent; only while in progress. */
  progress?: number
  /**
   * Display date: when it was sent, of the last answer once there is one, or of the redo request, which
   * removes the answer it asks for again. The product records no completion date.
   */
  date: string
}

/** Sample data: activities sent or under way. The finished ones come from selfCaptures. */
const OPEN_ACTIVITIES: Record<string, RespondentActivity[]> = {
  r7: [{ name: 'UK Activity', status: 'In progress', progress: 40, date: 'Oct 17' }],
  r12: [{ name: 'USA Activity', status: 'Sent', date: 'Oct 12' }],
  r19: [{ name: 'UK Activity', status: 'Redo requested', date: 'Oct 19' }],
  r21: [{ name: 'USA Activity', status: 'In progress', progress: 75, date: 'Oct 11' }],
  r23: [{ name: 'USA Activity', status: 'Sent', date: 'Oct 8' }],
}

const AI_ACTIVITY = 'Snack habits'
/** Questions in the sample AI interview. */
const AI_QUESTIONS = 10

/** The sample AI interview as an activity, which is what it is in the product; undefined when it wasn't sent. */
function aiActivity(r: Respondent): RespondentActivity | undefined {
  const activity = { name: AI_ACTIVITY, ai: true }
  if (r.ai.s === 'Completed') return { ...activity, status: 'Done', date: r.ai.sub }
  if (r.ai.s === 'Not started') return { ...activity, status: 'Sent', date: r.ai.sub.replace('Assigned ', '') }
  if (r.ai.s !== 'Partial') return undefined
  const stoppedAt = Number(r.ai.sub.replace(/\D/g, '')) || 1
  const date = new Date(`${r.lastActivity ?? r.addedOn}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
  return { ...activity, status: 'In progress', progress: ((stoppedAt - 1) / AI_QUESTIONS) * 100, date }
}

/** The respondent's async activities, AI interviews included, the latest first. */
export function respondentActivities(r: Respondent): RespondentActivity[] {
  if (r.activities) return r.activities
  const done = selfCaptures(r).map((a): RespondentActivity => ({ name: a.activity, status: 'Done', date: a.completedOn }))
  const ai = aiActivity(r)
  const time = (a: RespondentActivity) => Date.parse(withYear(a.date))
  return [...done, ...(OPEN_ACTIVITIES[r.id] ?? []), ...(ai ? [ai] : [])].sort((a, b) => time(b) - time(a))
}

export interface TechCheckResult {
  /** Mean Opinion Score of the connection, 1 (bad) to 5 (excellent). */
  mos: number
  browser: string
  os: string
}

const SAMPLE_DEVICES = [
  { browser: 'Safari 17.5', os: 'macOS 14.5' },
  { browser: 'Chrome 126', os: 'Windows 11' },
  { browser: 'Edge 126', os: 'Windows 10' },
  { browser: 'Firefox 127', os: 'macOS 13.6' },
]

/**
 * What the tech check recorded, or null until it is completed. Sample data: camera and mic
 * passed for everyone who completed it; MOS and device vary by respondent ID.
 */
export function techCheckResult(r: Respondent): TechCheckResult | null {
  if (r.tech !== 'Completed') return null
  const n = Number(r.pid.replace(/\D/g, '')) || 0
  return { mos: 3.8 + (n % 9) / 10, ...SAMPLE_DEVICES[n % SAMPLE_DEVICES.length] }
}

/** Sample timezones: panel recruits have none; UK phones get London, others rotate through US zones by ID. */
const US_SAMPLE_ZONES = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles']
function sampleTimezone(r: RawRespondent): string | undefined {
  if (r.src === 'rio') return undefined
  if (r.phone?.startsWith('+44')) return 'Europe/London'
  return US_SAMPLE_ZONES[(Number(r.pid.replace(/\D/g, '')) || 0) % US_SAMPLE_ZONES.length]
}

/* ---------- Screeners (names only for now) ---------- */

/** The project's Respondent.io screener: at most one per project. */
export const RIO_SCREENER = 'Respondent.io'
/** Screeners run elsewhere, whose responses were uploaded to the project. */
const UPLOADED_SCREENERS = ['Craft beer fans', 'UK pub-goers'] as const

/** Who took an uploaded screener as well. */
const OTHER_SCREENERS: Record<string, string[]> = {
  r2: ['UK pub-goers'],
  r6: ['Craft beer fans', 'UK pub-goers'],
  r8: ['Craft beer fans'],
  r11: ['UK pub-goers'],
  r13: ['Craft beer fans'],
  r17: ['UK pub-goers'],
}

/** Every screener in the project, in the order the cell menu and the filter list them. */
export const SCREENER_NAMES: readonly string[] = [RIO_SCREENER, ...UPLOADED_SCREENERS]

/**
 * Sample screeners: every respondent took the Respondent.io one, and a few took others too (see
 * OTHER_SCREENERS). Rows added in the table have none.
 */
export function sampleScreeners(r: Pick<Respondent, 'id' | 'noScreener'>): string[] {
  return r.noScreener ? [] : [RIO_SCREENER, ...(OTHER_SCREENERS[r.id] ?? [])]
}

export const respondents: Respondent[] = raw.map((r, i) =>
  enrichRespondent(
    { ...r, segments: { ...sampleSegments(r.pid), ...r.segments }, timezone: r.timezone ?? sampleTimezone(r), screeners: r.screeners ?? sampleScreeners(r) },
    i,
  ),
)

export const limitPII = false

/**
 * Scales a count from the loaded sample to the whole project, so every count on the page
 * (metrics, filter results) uses the same rule. Never rounds a match down to zero. The project
 * total is now the sample itself (see TOTAL_RESPONDENTS), so counts come back unchanged; kept in
 * case the prototype shows a larger project again.
 */
export function projectCount(sampleCount: number, sampleSize: number, total: number) {
  if (sampleCount === 0) return 0
  if (sampleCount === sampleSize) return total
  return Math.max(1, Math.round((sampleCount / sampleSize) * total))
}

export const SOURCE_LABELS: Record<Source, string> = {
  rio: 'Panel Recruit',
  member: 'Member Added',
}
export function sourceLabel(r: Respondent): string {
  return SOURCE_LABELS[r.src]
}

/** The screeners the respondent took; empty when none is set. */
export function screenerNames(r: Respondent): string[] {
  return r.screeners ?? []
}

/** "America/New_York · UTC-5", or null when the timezone is unknown. */
export function timezoneLabel(r: Respondent): string | null {
  return r.timezone ? `${r.timezone} · ${timezoneInfo(r.timezone).offsetLabel}` : null
}


/** Panel recruits have no contact details, and they stay read-only while PII is limited. */
export function canEditContact(r: Respondent) {
  return r.src !== 'rio' && !limitPII
}

export function idLine(r: Respondent): string {
  if (r.src === 'rio') return 'Panel recruit · no email'
  if (limitPII) return 'Contact hidden'
  return r.email || 'No email'
}

function firstName(r: Respondent) {
  return r.name.split(' ')[0]
}
export function dupInfo(r: Respondent, all: readonly Respondent[]): { tag: string; note: string } | null {
  const others = all.filter((x) => x.id !== r.id && firstName(x) === firstName(r))
  if (!others.length) return null
  if (r.src === 'rio') return { tag: 'Same first name', note: 'Panel recruit with the same first name as another, and no email to tell them apart.' }
  return { tag: 'Same first name', note: `Not to be confused with ${others[0].name} (${others[0].email || 'panel recruit'})` }
}

/* ---------- Status tones (Discuss DS soft tag variants) ---------- */

export type Tone = 'ok' | 'mid' | 'warn' | 'na'
const TONES: Record<Exclude<Tone, 'na'>, string[]> = {
  ok: ['Completed', 'Signed', 'Done', 'Confirmed'],
  mid: ['In progress', 'Scheduled', 'Assigned', 'Sent'],
  warn: ['Partial', 'Not started', 'Not scheduled', 'Attempted', 'Not sent', 'Not signed', 'Redo requested'],
}
export function tone(s: string): Tone {
  for (const k of Object.keys(TONES) as Array<keyof typeof TONES>) if (TONES[k].includes(s)) return k
  return 'na'
}

/** Sort rank for status columns: done first, missing last. */
export const SORT_ORDER: Record<string, number> = {
  Completed: 0, Signed: 0, Yes: 0,
  Assigned: 1, Partial: 2, Attempted: 2,
  'Not sent': 3, 'Not signed': 3,
  No: 4, 'Not assigned': 5, 'Not completed': 5, '—': 6,
}
