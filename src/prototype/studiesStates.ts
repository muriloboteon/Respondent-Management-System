import { M, type PastInterview, type Respondent, type RespondentActivity } from '@data/respondents'
import type { ScenarioId } from './scenarios'

/**
 * Prototype-only: the "Studies tab" states (see scenarios.ts). Each one opens the same respondent's
 * details on the Studies tab and replaces what they took part in, so the states compare side by side.
 */
export const STUDIES_RESPONDENT = 'r12'

interface Studies {
  /** The session assigned (see INTERVIEW_SESSIONS). */
  interview?: number
  invite?: Respondent['invite']
  role?: Respondent['role']
  /** "—": never sent. */
  tech: string
  /** Display date of the last attempt. */
  techOn?: string
  past?: PastInterview[]
  activities?: RespondentActivity[]
}

const SESSION = 2103
// The same as in the respondent's sample, so its consent form opens
const PILOT: PastInterview = { id: 'completed', name: 'US shoppers · Pilot', joinedAt: 'Oct 9, 09:58', recording: true }
const NOT_RECORDED: PastInterview = { id: 'concept', name: 'Concept test · Round 1', joinedAt: 'Sep 24, 16:03', recording: false }
const DONE: RespondentActivity = { name: 'USA Activity', status: 'Done', date: 'Oct 16' }
const AI_DONE: RespondentActivity = { name: 'Snack habits', ai: true, status: 'Done', date: 'Oct 14' }

const FULL: Studies = {
  interview: SESSION,
  invite: { status: 'Confirmed', sentOn: 'Oct 15' },
  role: 'Main',
  // Before the past interview, so it's an old one for the upcoming interview
  tech: 'Completed',
  techOn: 'Oct 8',
  past: [PILOT, NOT_RECORDED],
  activities: [DONE, AI_DONE, { name: 'Store visit', status: 'Sent', date: 'Oct 12' }],
}

const STUDIES_STATES: Partial<Record<ScenarioId, Studies>> = {
  'studies-empty': { tech: '—' },
  'studies-not-sent': { interview: SESSION, tech: 'Not sent' },
  'studies-sent': { interview: SESSION, invite: { status: 'Sent', sentOn: 'Oct 15' }, role: 'Backup', tech: 'Attempted', techOn: 'Oct 18' },
  'studies-confirmed': { interview: SESSION, invite: { status: 'Confirmed', sentOn: 'Oct 15' }, role: 'Main', tech: 'Completed', techOn: 'Oct 19' },
  'studies-past': { tech: 'Completed', techOn: 'Oct 8', past: [PILOT, NOT_RECORDED] },
  'studies-full': FULL,
  'studies-activities': {
    tech: '—',
    activities: [
      { name: 'Redo activity', status: 'Redo requested', date: 'Oct 19' },
      { name: 'Done activity', status: 'Done', date: 'Oct 18' },
      { name: 'Half-done activity', status: 'In progress', progress: 50, date: 'Oct 17' },
      { ...AI_DONE, date: 'Oct 16' },
      { name: 'Started activity, no answers', status: 'In progress', progress: 0, date: 'Oct 13' },
      { name: 'Sent activity', status: 'Sent', date: 'Oct 12' },
    ],
  },
  'studies-long': {
    tech: '—',
    past: [{ ...PILOT, id: 'long', name: 'Beverage choices in supermarkets and corner shops, United States · Session 12' }],
    activities: [
      { name: 'Film your weekly shopping trip and tell us how you choose between brands', status: 'In progress', progress: 75, date: 'Oct 17' },
      { name: 'Unpacking and storing the groceries at home with the rest of the family', ai: true, status: 'Sent', date: 'Oct 12' },
    ],
  },
  'studies-no-access': FULL,
  'studies-view-only': FULL,
}

/** What a "Studies tab" state changes in its respondent; undefined for any other state. */
export function studiesStateOf(id: ScenarioId): Partial<Respondent> | undefined {
  const s = STUDIES_STATES[id]
  if (!s) return undefined
  // The table's Async activities column follows the finished ones, AI interviews aside
  const done = s.activities?.find((a) => a.status === 'Done' && !a.ai)
  return {
    interviews: s.interview ? [s.interview] : [],
    invite: s.invite,
    role: s.role,
    tech: s.tech,
    techOn: s.techOn,
    pastInterviews: s.past ?? [],
    activities: s.activities ?? [],
    live: done ? M('Completed', done.date) : M('Not assigned'),
    liveDoc: done ? 'Completed' : 'Not completed',
  }
}
