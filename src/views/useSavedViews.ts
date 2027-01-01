import { useEffect, useMemo, useState } from 'react'
import type { ToastMessage } from '../components/Toast'
import { activeConditions } from '../filters/filters'
import { viewStorage } from './viewStorage'
import { DEFAULT_VIEW_STATE, forTable, newViewId, snapshot, viewChanges, type SavedView, type ViewState } from './views'

export interface InitialSetup {
  views: SavedView[]
  /** Null: no view. */
  activeViewId: string | null
  /** What the table opens with. */
  state: ViewState
}

/** The view open when the page was left (with its unsaved changes), or the table without a view as last left. */
export function loadInitialSetup(): InitialSetup {
  const views = viewStorage.loadViews()
  const session = viewStorage.loadSession()
  const view = views.find((v) => v.id === session.activeViewId)
  if (view) return { views, activeViewId: view.id, state: forTable(session.working ?? view.state) }
  return { views, activeViewId: null, state: forTable(viewStorage.loadDefaultState() ?? DEFAULT_VIEW_STATE) }
}

const NO_VIEWS: SavedView[] = []
const NO_CHANGES = { filters: false, columns: false }

type Notify = (text: string, action?: ToastMessage['action'], plain?: boolean) => void

/**
 * Saved views on top of the table's own state: which view is open (none: everyone), what on
 * the table it doesn't keep yet, and the actions on views. As in Rally UXR, every view is shared with the
 * team and nothing is saved on its own. `current` is the table's setup; `apply` replaces it.
 * `extraViews` are views listed after the others while passed (prototype states). Changes to them last as long, and aren't stored.
 * `paused`: the table shows a prototype state's setup, so it isn't kept for the next visit.
 */
export function useSavedViews({
  initial,
  current,
  apply,
  notify,
  extraViews = NO_VIEWS,
  paused = false,
}: {
  initial: InitialSetup
  current: ViewState
  apply: (state: ViewState) => void
  notify: Notify
  extraViews?: SavedView[]
  paused?: boolean
}) {
  const [saved, setSaved] = useState(initial.views)
  /** What changed in the extra views, by id (null: deleted). */
  const [extraChanges, setExtraChanges] = useState<Record<string, Partial<SavedView> | null>>({})
  useEffect(() => setExtraChanges({}), [extraViews])
  const list = useMemo(
    () => [...saved, ...extraViews.filter((v) => extraChanges[v.id] !== null).map((v) => ({ ...v, ...extraChanges[v.id] }))],
    [saved, extraViews, extraChanges],
  )
  const isExtra = (id: string) => extraViews.some((v) => v.id === id)
  const [activeId, setActiveId] = useState(initial.activeViewId)
  const find = (id: string | null) => list.find((v) => v.id === id) ?? null

  const activeView = find(activeId)
  /** What changed on the table since the open view was saved (nothing without a view). */
  const changes = activeView ? viewChanges(current, activeView.state) : NO_CHANGES
  const edited = changes.filters || changes.columns
  /** No view open, and the person's own filters on. */
  const filtered = !activeView && activeConditions(current.conditions).length > 0

  useEffect(() => viewStorage.saveViews(saved), [saved])

  // Without a view, the table is kept as it is for the next visit; an open view keeps its unsaved
  // changes until they are saved, reset or dropped by opening another view.
  const currentJson = JSON.stringify(snapshot(current))
  useEffect(() => {
    if (paused) return
    const state = JSON.parse(currentJson) as ViewState
    if (activeView === null) {
      viewStorage.saveDefaultState(state)
      viewStorage.saveSession({ activeViewId: null, working: null })
    } else {
      viewStorage.saveSession({ activeViewId: activeView.id, working: edited ? state : null })
    }
  }, [currentJson, activeView?.id, edited, paused])

  /** The table without a view: the user's own columns, and no filters, so none carry over from a view. */
  const withoutView = (): ViewState => ({ ...(viewStorage.loadDefaultState() ?? DEFAULT_VIEW_STATE), conditions: [] })

  /** Puts back a setup exactly as it was, with the view that was open (null: no view). */
  const restore = (id: string | null, state: ViewState) => {
    apply(forTable(state))
    setActiveId(id)
  }

  /**
   * Opens a view (null: leaves the open one, for everyone without filters). What was on the table and isn't in a view,
   * unsaved changes or the person's own filters, goes; the toast's Undo brings it back.
   */
  const open = (id: string | null) => {
    const view = find(id)
    if (edited || filtered) {
      const state = snapshot(current)
      const text = activeView ? `Changes to “${activeView.name}” weren’t saved` : 'Your filters were removed'
      notify(text, { label: 'Undo', onClick: () => restore(activeView?.id ?? null, state) }, true)
    }
    restore(view?.id ?? null, view ? view.state : withoutView())
  }

  /** Saves the table as a new view and opens it. The view that was open stays as it was saved. */
  const create = (name: string, description: string) => {
    const view: SavedView = { id: newViewId(), name, ...(description && { description }), state: snapshot(current) }
    setSaved((prev) => [...prev, view])
    setActiveId(view.id)
    notify(`View “${name}” created`)
  }

  const update = (id: string, patch: Partial<SavedView>) => {
    if (isExtra(id)) setExtraChanges((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }))
    else setSaved((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)))
  }

  /** Keeps the table as it is in the open view, for the whole team. */
  const saveChanges = () => {
    if (!activeView) return
    const before = activeView.state
    update(activeView.id, { state: snapshot(current) })
    // Undo takes back the save, not the changes on the table, which are unsaved again.
    notify(`“${activeView.name}” saved for everyone`, { label: 'Undo', onClick: () => update(activeView.id, { state: before }) })
  }

  /** Takes the table back to the open view as it was saved. */
  const reset = () => {
    if (activeView) apply(forTable(activeView.state))
  }

  const editDetails = (id: string, name: string, description: string) => {
    update(id, { name, description: description || undefined })
    notify(`View “${name}” updated`)
  }

  /** Deletes for good (asked before, in the list). The open view's table goes back to having no view. */
  const remove = (id: string) => {
    const view = find(id)
    if (!view) return
    if (isExtra(id)) setExtraChanges((prev) => ({ ...prev, [id]: null }))
    else setSaved((prev) => prev.filter((v) => v.id !== id))
    if (activeId === id) restore(null, withoutView())
    notify(`View “${view.name}” deleted`)
  }

  return { list, activeView, current, changes, edited, filtered, open, restore, create, saveChanges, reset, editDetails, remove }
}

export type SavedViewsApi = ReturnType<typeof useSavedViews>
