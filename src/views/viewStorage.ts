import { newCondition } from '../filters/filters'
import { TEST_MODE } from '../prototype/testMode'
import { DEFAULT_VIEW_STATE, parseSavedView, parseViewState, type SavedView, type ViewState } from './views'

/**
 * Where saved views and the current user's table setup are kept. Everything goes through this
 * interface, so the localStorage version below can later be swapped for calls to an API.
 */
export interface ViewStorage {
  /** The project's views, shared by everyone on the team, in the order they were created. */
  loadViews(): SavedView[]
  saveViews(views: SavedView[]): void
  /** The table without a view, as the user last left it; null until they change something. */
  loadDefaultState(): ViewState | null
  saveDefaultState(state: ViewState): void
  /** The view open when the page was left, and its unsaved changes (null: no changes). */
  loadSession(): ViewSession
  saveSession(session: ViewSession): void
}

export interface ViewSession {
  /** Null: no view. */
  activeViewId: string | null
  working: ViewState | null
}

const KEYS = {
  views: 'respondent-hub:drawer-2:saved-views:v2',
  // Before every view was shared, only the user's own were kept.
  ownViews: 'respondent-hub:drawer-2:saved-views:v1',
  defaultState: 'respondent-hub:drawer-2:default-view:v1',
  session: 'respondent-hub:drawer-2:view-session:v1',
  // Before saved views, only the column order and pinning were remembered.
  legacyOrder: 'respondent-hub:drawer-2:column-order',
  legacyPinning: 'respondent-hub:drawer-2:column-pinning',
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be unavailable (private mode, blocked site data); changes then last for the session only.
  }
}

/** Sample views from teammates, standing in for what an API would return. */
const SAMPLE_VIEWS: SavedView[] = [
  {
    id: 'shared-ready',
    name: 'Ready for interviews',
    description: 'Signed the consent form and passed the tech check.',
    state: {
      ...DEFAULT_VIEW_STATE,
      conditions: [newCondition('consent', ['Signed']), newCondition('tech', ['Completed'])],
    },
  },
  {
    id: 'shared-consent',
    name: 'Consent follow-up',
    description: 'Consent forms still to be signed, with contact details.',
    state: {
      ...DEFAULT_VIEW_STATE,
      conditions: [newCondition('consent', ['Not signed'])],
      columnVisibility: { live: false, tech: false, prior: false, fav: false },
      columnOrder: ['respondent', 'email', 'phone', 'consent', 'prework', 'pid', 'screener', 'qualification'],
      sorting: [{ id: 'source', desc: false }],
    },
  },
]

const parseViews = (stored: unknown) =>
  Array.isArray(stored) ? stored.map(parseSavedView).filter((v): v is SavedView => v !== null) : []

export const localViewStorage: ViewStorage = {
  loadViews() {
    const stored = read(KEYS.views)
    if (Array.isArray(stored)) return parseViews(stored)
    // The first time, the views people saved on their own join the team's.
    return [...SAMPLE_VIEWS, ...parseViews(read(KEYS.ownViews))]
  },
  saveViews(views) {
    write(KEYS.views, views)
  },
  loadDefaultState() {
    const stored = parseViewState(read(KEYS.defaultState))
    if (stored) return stored
    // Keep the column order and pinning people set up before views existed.
    const order = read(KEYS.legacyOrder)
    const pinning = read(KEYS.legacyPinning)
    if (order === null && pinning === null) return null
    return parseViewState({ ...DEFAULT_VIEW_STATE, columnOrder: order, columnPinning: pinning ?? DEFAULT_VIEW_STATE.columnPinning })
  },
  saveDefaultState(state) {
    write(KEYS.defaultState, state)
  },
  loadSession() {
    const stored = read(KEYS.session)
    if (typeof stored !== 'object' || stored === null) return { activeViewId: null, working: null }
    const s = stored as Record<string, unknown>
    return {
      activeViewId: typeof s.activeViewId === 'string' ? s.activeViewId : null,
      working: parseViewState(s.working),
    }
  },
  saveSession(session) {
    write(KEYS.session, session)
  },
}

/** Usability tests (?test=1): nothing is read from or left in the browser, so every load starts clean. */
function memoryViewStorage(): ViewStorage {
  let views: SavedView[] = SAMPLE_VIEWS
  let defaultState: ViewState | null = null
  let session: ViewSession = { activeViewId: null, working: null }
  return {
    loadViews: () => views,
    saveViews: (next) => void (views = next),
    loadDefaultState: () => defaultState,
    saveDefaultState: (state) => void (defaultState = state),
    loadSession: () => session,
    saveSession: (next) => void (session = next),
  }
}

export const viewStorage: ViewStorage = TEST_MODE ? memoryViewStorage() : localViewStorage
