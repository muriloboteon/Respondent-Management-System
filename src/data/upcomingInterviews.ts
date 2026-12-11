/**
 * Sample data for Fielding › Upcoming Interviews, copied from the Figma reference
 * ("Unique Respondent links", node 18:2243). Not linked to the project's respondents yet:
 * the page only replicates today's UI.
 */

export type TechCheckStatus = 'Not Sent' | 'Attempted • Video Not Submitted' | 'Good!'
export type FormStatus = 'None Assigned' | 'Not Signed'

export interface InterviewRespondent {
  name: string
  role: 'Main' | 'Backup'
  techCheck: TechCheckStatus
  form: FormStatus
  /** Has self captures (the column shows only an icon). */
  selfCaptures?: boolean
  /** "Not Sent", or when the invite went out. */
  invite: string
  email: string
  phone?: string
}

export interface UpcomingInterview {
  name: string
  id: number
  /** Display date and time. */
  when: string
  /** The same moment as an ISO date-time, for sorting. */
  startsAt: string
  /** Moved from its first date (the date shows the reschedule icon). */
  rescheduled?: boolean
  type: string
  devices: string
  /** Unset until one is picked (the cell offers "Select Recruiter"). */
  recruiter?: string
  /** ISO country code; only Brazil has a flag so far. */
  country: 'BR'
  /** Free text about the session; unset when there is none. */
  notes?: string
  respondents: InterviewRespondent[]
}

export const UPCOMING_INTERVIEWS: readonly UpcomingInterview[] = [
  {
    name: 'IDI 1 - Brazil', id: 701431, when: 'February 10, 5:40 pm', startsAt: '2027-02-10T17:40', rescheduled: true,
    type: 'IDI (1 respondent)', devices: 'All Devices', country: 'BR',
    respondents: [
      { name: 'Ana', role: 'Main', techCheck: 'Not Sent', form: 'None Assigned', invite: 'Not Sent', email: 'ana.souza@example.com', phone: '+5511990001001' },
      { name: 'Bruno', role: 'Main', techCheck: 'Attempted • Video Not Submitted', form: 'None Assigned', invite: 'Not Sent', email: 'bruno.lima@example.com', phone: '+5511990001002' },
      { name: 'Carla', role: 'Main', techCheck: 'Not Sent', form: 'None Assigned', invite: 'Sent Dec 4, 2:25 pm', email: 'carla@example.com' },
      { name: 'Diego', role: 'Main', techCheck: 'Not Sent', form: 'None Assigned', selfCaptures: true, invite: 'Not Sent', email: 'diego.alves@example.com' },
      { name: 'Elisa', role: 'Backup', techCheck: 'Good!', form: 'None Assigned', invite: 'Sent May 30, 12:42 pm', email: 'elisa.r@example.com', phone: '+5511990001005' },
      { name: 'Fábio', role: 'Backup', techCheck: 'Good!', form: 'Not Signed', selfCaptures: true, invite: 'Not Sent', email: 'fabio.test@example.com' },
    ],
  },
  {
    name: 'IDI 2 - Brazil', id: 769333, when: 'February 11, 5:40 pm', startsAt: '2027-02-11T17:40',
    type: 'IDI (1 respondent)', devices: 'All Devices', country: 'BR',
    respondents: [
      { name: 'Gabriela', role: 'Main', techCheck: 'Good!', form: 'None Assigned', invite: 'Not Sent', email: 'gabriela.m@example.com', phone: '+5511990002001' },
    ],
  },
  {
    name: 'IDI 3 - Brazil', id: 967774, when: 'February 12, 5:40 pm', startsAt: '2027-02-12T17:40',
    type: 'IDI (1 respondent)', devices: 'All Devices', country: 'BR',
    respondents: [
      { name: 'Heitor', role: 'Main', techCheck: 'Good!', form: 'None Assigned', invite: 'Not Sent', email: 'heitor.c@example.com', phone: '+5511990003001' },
    ],
  },
  {
    name: 'IDI 4 - Brazil', id: 984120, when: 'February 13, 5:40 pm', startsAt: '2027-02-13T17:40',
    type: 'IDI (1 respondent)', devices: 'All Devices', country: 'BR',
    respondents: [],
  },
]
