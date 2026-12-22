import { INTERVIEW_SESSIONS, type InterviewSession } from '@data/respondents'
import type { MenuItem } from './FloatingMenu'

/*
 * One set of respondent actions, used by the bulk actions, the row menu and the detail
 * panel: Assign (the three research methods), Segment, Export and Remove (RemoveConfirm).
 */

/** The research methods. "Interviews" opens a submenu of the project's interview sessions (see withInterviewSessions). */
export const ASSIGN_ITEMS: MenuItem[] = [{ label: 'Interviews' }, { label: 'AI interview' }]

/**
 * The Assign items with the project's interview sessions as the submenu of "Interviews". A respondent
 * can be in several sessions: `assigned` are the ones a single respondent is already in (checked, and
 * picking one again takes them out); omit it for several respondents, where a pick adds them all.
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

export const SEGMENT_ITEMS: MenuItem[] = [{ label: 'Add to segment…' }, { label: 'Remove from segment…' }]
