import { INTERVIEW_SESSIONS, type InterviewSession } from '@data/respondents'
import type { MenuItem } from './FloatingMenu'

/*
 * One set of respondent actions, used by the bulk actions, the row menu and the detail
 * panel: Assign, Export and Remove (RemoveConfirm).
 */

/** What respondents can be assigned to. "Interviews" opens a submenu of the project's interview sessions (see withInterviewSessions). */
export const ASSIGN_ITEMS: MenuItem[] = [{ label: 'Interviews' }]

/**
 * The Assign items with the project's interview sessions as the submenu of "Interviews". A respondent
 * is in one session at most: `assigned` holds the one a single respondent is already in (checked, and
 * picking it again takes them out); omit it for several respondents, where a pick assigns them all.
 */
export function withInterviewSessions(items: MenuItem[], onPick: (session: InterviewSession) => void, assigned?: readonly number[]): MenuItem[] {
  return items.map((item) =>
    item.label === 'Interviews'
      ? {
          ...item,
          submenuLabel: 'Interview sessions',
          submenuEmpty: 'No interviews in this project yet.',
          submenu: INTERVIEW_SESSIONS.map((s) => ({
            label: s.name,
            description: `${s.when} · ID ${s.id}`,
            checked: assigned ? assigned.includes(s.id) : undefined,
            onSelect: () => onPick(s),
          })),
        }
      : item,
  )
}
