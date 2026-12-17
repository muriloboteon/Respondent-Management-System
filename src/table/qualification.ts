import type { Respondent } from '@data/respondents'
import { screenerResponse } from './screener'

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

/** The result of the sample screener (see screener.ts), before anyone changes it by hand. */
function screenerQualification(r: Respondent): Qualification {
  return screenerResponse(r).qualified ? 'Qualified' : 'Disqualified'
}

/** Whether the respondent passed the screener, or the status someone set by hand. Blank for rows added in the table. */
export function qualification(r: Respondent): Qualification | undefined {
  return r.qualification ?? (r.noScreener ? undefined : screenerQualification(r))
}
