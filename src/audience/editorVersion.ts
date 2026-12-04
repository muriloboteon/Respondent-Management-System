import { useSyncExternalStore } from 'react'
import type { Route } from '../study/router'

/*
 * Which audience editor the prototype opens, to compare the two: the modal over the Audience
 * Profiles page, or the full page (AudienceEditorPage). Remembered in this browser and shared, so
 * every link to the editor (page, cards, Overview) follows the switch.
 */
export type EditorVersion = 'modal' | 'page'

/**
 * The modal is hidden for now: only the full page opens, and the switch is gone. Its code stays until
 * it is deleted for good; set to false to bring the switch back.
 */
export const MODAL_HIDDEN = true

export const isEditorVersion = (v: unknown): v is EditorVersion => v === 'modal' || v === 'page'

const KEY = 'respondent-hub:drawer-2:audience-editor'
const listeners = new Set<() => void>()

function read(): EditorVersion {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return isEditorVersion(v) ? v : 'modal'
  } catch {
    return 'modal'
  }
}

export function setEditorVersion(v: EditorVersion) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v))
  } catch {
    // Storage can be unavailable; the switch then doesn't stick.
  }
  listeners.forEach((l) => l())
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

export function useEditorVersion(): EditorVersion {
  const stored = useSyncExternalStore(subscribe, read)
  return MODAL_HIDDEN ? 'page' : stored
}

/** Where the editor for an audience (its id, or 'new') opens in the chosen version. */
export function editorRoute(version: EditorVersion, audience: string): Route {
  return version === 'modal' ? { name: 'audiences', audience } : { name: 'audience-page', audience }
}
