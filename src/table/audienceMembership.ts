import type { Respondent } from '@data/respondents'
import { audienceLabel, matches, type ProjectAudience } from '../audience/model'
import { getProjectAudiences } from '../audience/store'

/*
 * Which of the project's audiences each respondent is in. The audiences are set on the project
 * Audiences page (see audience/model.ts); membership follows their criteria, so it isn't edited in the
 * grid: change a respondent's segments, or the audience's criteria, and the column follows.
 */

export { audienceLabel }

/** The project's audiences, as the Audiences page last saved them. */
export const projectAudiences = getProjectAudiences

/** The ids of the audiences whose criteria the respondent matches. */
export function respondentAudienceIds(r: Respondent, audiences: readonly ProjectAudience[] = projectAudiences()): string[] {
  return audiences.filter((a) => matches(r, a)).map((a) => a.id)
}

/** The audiences a respondent is in, by name, for the table cell. */
export function respondentAudienceNames(r: Respondent, audiences: readonly ProjectAudience[] = projectAudiences()): string[] {
  return audiences.filter((a) => matches(r, a)).map(audienceLabel)
}
