import type { Respondent } from '@data/respondents'

export const QUALIFICATIONS = ['Qualified', 'Disqualified'] as const
export type Qualification = (typeof QUALIFICATIONS)[number]

/*
 * The status is edited in the table, so it lives on the respondent. Declared here rather than in
 * the shared sample data, so the other variants stay as they are: it's optional, and unset means
 * the sample screener result below.
 */
declare module '@data/respondents' {
  interface Respondent {
    /** Set once someone changes it in the table; until then the sample result applies. */
    qualification?: Qualification
  }
}

/** Sample screener results: these respondents were screened out, everyone else qualified. */
const DISQUALIFIED = new Set(['r4', 'r11', 'r20', 'r29'])

/** Whether the respondent passed the screener, or the status someone set by hand. */
export function qualification(r: Respondent): Qualification {
  return r.qualification ?? (DISQUALIFIED.has(r.id) ? 'Disqualified' : 'Qualified')
}
