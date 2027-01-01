import { Button, Input, Textarea } from '@discuss-ds/ui'
import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useDismiss } from '../hooks/useDismiss'
import type { SavedViewsApi } from '../views/useSavedViews'
import { NO_VIEW_NAME, VIEW_DESCRIPTION_MAX, VIEW_NAME_MAX, shownColumns, viewNameError, type SavedView, type ViewState } from '../views/views'
import { activeConditions } from '../filters/filters'
import { ConfirmDialog } from './ConfirmDialog'
import { FilterChipText } from './FilterChips'
import { FloatingMenu, anchorFor, useAnchoredPosition } from './FloatingMenu'
import { Icon } from './Icon'
import { keepTabInside } from './keepTabInside'
import { moveMenuFocus } from './menuFocus'

/** The Views button (or what shows the open view, in the other versions), which the list of views and the view's form open under. */
export const VIEWS_ANCHOR = 'views'
/** The Save button, which its menu opens under. */
const SAVE_ANCHOR = 'view-save'
const viewMenuAnchor = (id: string) => `view-menu:${id}`

/** After an action whose own button leaves, the focus goes back to the Views button. */
export const focusButton = () => requestAnimationFrame(() => anchorFor(VIEWS_ANCHOR)?.focus())

/** How a version of the views sets up its list (see prototype/viewsVersion). */
export interface ViewsListOptions {
  /** A search above the list. */
  search?: boolean
  /**
   * The saved views under a heading, with the check before the name, so it never trades places with the ⋯.
   * "All respondents" comes before them only while a view is open, as the way out of it.
   */
  grouped?: boolean
  /** A view's actions open from a gear that is always there, instead of a ⋯ on hover. */
  gear?: boolean
  /** Picking the open view again takes the table back to it as saved (for a version without a Discard). */
  reopens?: boolean
  createLabel?: string
  editLabel?: string
}

/**
 * What the views open, in any version: the list of views, the form that creates or edits one, and the
 * question before deleting. `newAnchor`: what the form of a new view opens under.
 */
export function useViewLayers(
  views: SavedViewsApi,
  canManage: boolean,
  { newAnchor = VIEWS_ANCHOR, align = 'end', list = { search: true } }: { newAnchor?: string; align?: 'start' | 'end'; list?: ViewsListOptions } = {},
) {
  /** What is open: the list, or the form of a view (`editing`) or of a new one. */
  const [layer, setLayer] = useState<'list' | 'form' | null>(null)
  const [editing, setEditing] = useState<SavedView | null>(null)
  const [deleting, setDeleting] = useState<SavedView | null>(null)

  const close = () => setLayer(null)
  const openForm = (view: SavedView | null) => {
    setEditing(view)
    setLayer('form')
  }
  const askDelete = (view: SavedView) => {
    close()
    setDeleting(view)
  }

  const node = (
    <>
      {layer === 'list' && (
        <ViewsList views={views} canManage={canManage} align={align} options={list} onClose={close} onCreate={() => openForm(null)} onEdit={openForm} onDelete={askDelete} />
      )}
      {layer === 'form' && canManage && (
        <ViewForm
          key={editing?.id ?? 'new'}
          views={views}
          editing={editing ?? undefined}
          anchorKey={editing ? VIEWS_ANCHOR : newAnchor}
          align={align}
          onSave={(name, description) => {
            if (editing) views.editDetails(editing.id, name, description)
            else views.create(name, description)
            close()
            focusButton()
          }}
          onClose={close}
        />
      )}
      {deleting &&
        createPortal(
          <ConfirmDialog
            title={`Delete “${deleting.name}”?`}
            confirmLabel="Delete"
            onConfirm={() => {
              views.remove(deleting.id)
              setDeleting(null)
              focusButton()
            }}
            onCancel={() => {
              setDeleting(null)
              focusButton()
            }}
          >
            The whole team loses this view, and it can’t be undone. Respondents aren’t affected.
          </ConfirmDialog>,
          document.body,
        )}
    </>
  )
  return { layer, toggleList: () => setLayer(layer ? null : 'list'), openForm, close, askDelete, node }
}

/**
 * Saved views, beside Columns. The button has the open view's name, in the accent color, and opens a list that
 * is only for picking one (as shadcn's combobox). What to do with unsaved changes stays out of the list
 * (as Linear's save): Discard and Save come before the button once the table differs from the view, so
 * the button and Columns don't move. The rules are Rally UXR's: every view is shared with the team, and
 * nothing is saved on its own.
 */
export function ViewsButton({ views, canManage }: { views: SavedViewsApi; canManage: boolean }) {
  const { layer, toggleList, openForm, node } = useViewLayers(views, canManage)
  const [saveOpen, setSaveOpen] = useState(false)
  const view = views.activeView

  return (
    <>
      {view && views.edited && (
        <div className="view-save" role="group" aria-label={`Unsaved changes in ${view.name}`}>
          <Button
            variant="ghost"
            size="sm"
            title={`Back to “${view.name}” as it was saved`}
            onClick={() => {
              views.reset()
              focusButton()
            }}
          >
            Discard
          </Button>
          {canManage && (
            <Button size="sm" data-menu-anchor={SAVE_ANCHOR} aria-haspopup="menu" aria-expanded={saveOpen} onClick={() => setSaveOpen(!saveOpen)}>
              Save
              <Icon name="caretDown" small />
            </Button>
          )}
        </div>
      )}
      {view ? (
        <button
          type="button"
          className="view-applied"
          data-menu-anchor={VIEWS_ANCHOR}
          aria-haspopup="dialog"
          aria-expanded={layer !== null}
          aria-label={`Views: ${view.name}`}
          title={view.name}
          onClick={toggleList}
        >
          <Icon name="stack" />
          <span>{view.name}</span>
          <Icon name="caretDown" small />
        </button>
      ) : (
        <Button variant="outline" size="sm" data-menu-anchor={VIEWS_ANCHOR} aria-haspopup="dialog" aria-expanded={layer !== null} onClick={toggleList}>
          <Icon name="stack" />
          Views
          <Icon name="caretDown" small />
        </Button>
      )}

      {saveOpen && view && views.edited && canManage &&
        createPortal(
          <FloatingMenu
            anchorKey={SAVE_ANCHOR}
            label="Save changes"
            width={280}
            align="end"
            items={[
              {
                label: 'Save for everyone',
                description: `Changes “${view.name}” for the whole team`,
                onSelect: () => {
                  views.saveChanges()
                  focusButton()
                },
              },
              { label: 'Save as new view', description: `Keeps “${view.name}” as it was`, onSelect: () => openForm(null) },
            ]}
            onClose={() => setSaveOpen(false)}
          />,
          document.body,
        )}
      {node}
    </>
  )
}

/** In place of the list before the first view: what a view is, in one sentence, and creating one (without `onCreate`, View only). */
function NoViews({ onCreate }: { onCreate?: () => void }) {
  return (
    <div className="no-views">
      <h2>{onCreate ? 'Save this table as a view' : 'No views yet'}</h2>
      <p>
        {onCreate
          ? 'A view keeps your filters, columns and sort, so anyone on the team can reopen them in one click.'
          : 'A view keeps a set of filters, columns and sort. The ones your team creates appear here.'}
      </p>
      {onCreate && (
        <Button size="sm" onClick={onCreate}>
          <Icon name="plus" />
          Create view
        </Button>
      )}
    </div>
  )
}

/**
 * The list under the button, only for picking a view: a search, "All respondents" and the views by name, the
 * open one with a check, then creating one. A view's ⋯, on hover, takes the check's place.
 */
function ViewsList({
  views,
  canManage,
  align,
  options,
  onClose,
  onCreate,
  onEdit,
  onDelete,
}: {
  views: SavedViewsApi
  canManage: boolean
  align: 'start' | 'end'
  options: ViewsListOptions
  onClose: () => void
  onCreate: () => void
  onEdit: (view: SavedView) => void
  onDelete: (view: SavedView) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  /** The view whose ⋯ menu is open. */
  const [menuFor, setMenuFor] = useState<SavedView | null>(null)
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = [null, ...views.list].filter((v) => (v?.name ?? NO_VIEW_NAME).toLowerCase().includes(q))
  /** What the table shows: a view, edited or not, or everyone (null), which filters take it away from. */
  const isOpen = (v: SavedView | null) => v?.id === views.activeView?.id && !views.filtered
  const pick = (v: SavedView | null) => {
    // The open view again would drop its changes, which is what Discard is for (or this, without one).
    if (!isOpen(v) || (options.reopens && views.edited)) views.open(v?.id ?? null)
    close(true)
  }

  const close = (restoreFocus: boolean) => {
    onClose()
    if (restoreFocus) focusButton()
  }
  useDismiss(true, `.views-pop, .menu, [data-menu-anchor="${VIEWS_ANCHOR}"]`, (reason) => close(reason === 'escape'))
  useAnchoredPosition(ref, VIEWS_ANCHOR, align)
  useLayoutEffect(() => {
    const el = ref.current!
    // Like the other searchable lists, it starts in the search; without views there is none
    ;(el.querySelector<HTMLElement>('input') ?? el.querySelector<HTMLElement>('button') ?? el).focus({ preventScroll: true })
  }, [])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    keepTabInside(e)
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || !ref.current!.contains(e.target as Node)) return
    e.preventDefault()
    moveMenuFocus(Array.from(ref.current!.querySelectorAll<HTMLElement>('.view-option')), e.key === 'ArrowDown' ? 1 : -1)
  }

  const row = (v: SavedView | null) => (
    <li key={v?.id ?? 'all'} className={options.gear ? 'view-row has-gear' : 'view-row'}>
      <button type="button" className="view-option" title={v?.description} aria-current={isOpen(v) || undefined} onClick={() => pick(v)}>
        {options.grouped && <span className="view-check">{isOpen(v) && <Icon name="check" />}</span>}
        <span>{v?.name ?? NO_VIEW_NAME}</span>
        {!options.grouped && isOpen(v) && <Icon name="check" />}
      </button>
      {v && canManage && (
        <button
          type="button"
          className="icon-btn view-row-menu"
          data-menu-anchor={viewMenuAnchor(v.id)}
          aria-haspopup="menu"
          aria-expanded={menuFor?.id === v.id}
          aria-label={`Actions for ${v.name}`}
          onClick={() => setMenuFor(menuFor?.id === v.id ? null : v)}
        >
          <Icon name={options.gear ? 'gear' : 'dotsHorizontal'} />
        </button>
      )}
    </li>
  )

  return createPortal(
    <>
      <div ref={ref} className={options.grouped && views.list.length > 0 ? 'views-pop is-grouped' : 'views-pop'} role="dialog" aria-label="Views" onKeyDown={onKeyDown}>
        {views.list.length === 0 ? (
          <NoViews onCreate={canManage ? onCreate : undefined} />
        ) : (
          <>
            {options.search && (
              <div className="cmd-search">
                <Icon name="search" />
                <input
                  type="text"
                  aria-label="Find a view"
                  placeholder="Find a view"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    // A search picks its first match
                    if (e.key === 'Enter' && q && shown.length > 0) {
                      e.preventDefault()
                      pick(shown[0])
                    }
                  }}
                />
              </div>
            )}
            {shown.length === 0 && <p className="cmd-empty">No results found</p>}
            {shown.length > 0 && !options.grouped && (
              <ul className="view-list" aria-label="Views">
                {shown.map(row)}
              </ul>
            )}
            {options.grouped && (
              <>
                {views.activeView && (
                  <ul className="view-list is-all" aria-label="No view">
                    {row(null)}
                  </ul>
                )}
                <div className="view-group">
                  <p className="cmd-heading" id="saved-views-h">Saved views</p>
                  <ul className="view-list" aria-labelledby="saved-views-h">
                    {views.list.map(row)}
                  </ul>
                </div>
              </>
            )}
            {canManage && (
              <div className="view-create">
                <button type="button" className="view-option" onClick={onCreate}>
                  <Icon name="plus" />
                  <span>{options.createLabel ?? 'Create view'}</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
      {menuFor && (
        <FloatingMenu
          key={menuFor.id}
          anchorKey={viewMenuAnchor(menuFor.id)}
          label={`Actions for ${menuFor.name}`}
          align="end"
          items={[
            { label: options.editLabel ?? 'Edit details', icon: 'pencil', onSelect: () => onEdit(menuFor) },
            { label: 'Delete', icon: 'trash', danger: true, separatorBefore: true, onSelect: () => onDelete(menuFor) },
          ]}
          onClose={() => setMenuFor(null)}
        />
      )}
    </>,
    document.body,
  )
}

/** Room kept between the form and the window's bottom edge. */
const FORM_MARGIN = 12

/**
 * Creates a view, laid out as in Rally UXR: a header, the name and description, then what the view keeps
 * (the filters as chips, the columns as a list), and the actions in a footer. Only the middle scrolls, so
 * the actions are always in view. With `editing` it shows what that view has saved, to read only: filters
 * and columns change in the table. Enter in the name saves; Escape or a click outside closes without saving.
 */
function ViewForm({
  views,
  editing,
  anchorKey,
  align,
  onSave,
  onClose,
}: {
  views: SavedViewsApi
  /** The view being edited; omit to create one. */
  editing?: SavedView
  anchorKey: string
  align: 'start' | 'end'
  onSave: (name: string, description: string) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLFormElement>(null)
  const [name, setName] = useState(editing?.name ?? '')
  const [description, setDescription] = useState(editing?.description ?? '')
  // The error shows once saving is tried; typing again clears it until the next try.
  const [tried, setTried] = useState(false)
  const error = tried ? viewNameError(name, views.list, editing?.id) : null

  const close = (restoreFocus: boolean) => {
    onClose()
    if (restoreFocus) anchorFor(anchorKey)?.focus()
  }
  useDismiss(true, `.view-form, [data-menu-anchor="${anchorKey}"]`, (reason) => close(reason === 'escape'))
  // As tall as the room under the button allows; before the position, which depends on the height.
  useLayoutEffect(() => {
    const fit = () => {
      const anchor = anchorFor(anchorKey)
      if (anchor && ref.current) ref.current.style.maxHeight = `${Math.max(320, window.innerHeight - anchor.getBoundingClientRect().bottom - FORM_MARGIN)}px`
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [anchorKey])
  useAnchoredPosition(ref, anchorKey, align)
  useLayoutEffect(() => {
    const input = ref.current?.querySelector<HTMLInputElement>('#view-name')
    input?.focus({ preventScroll: true })
    input?.select()
  }, [])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (viewNameError(name, views.list, editing?.id)) {
      ref.current?.querySelector<HTMLInputElement>('#view-name')?.focus()
      return
    }
    onSave(name.trim(), description.trim())
  }

  const title = editing ? 'Edit view' : 'Create view'
  const help = !editing
    ? 'Save your current filters, columns and sort as a view for the team.'
    : views.edited && views.activeView?.id === editing.id
      ? 'Your unsaved changes to the table aren’t included here.'
      : 'To change its filters or columns, open the view and change the table.'
  return createPortal(
    <form ref={ref} className="view-form" role="dialog" aria-label={title} onSubmit={submit} onKeyDown={keepTabInside} noValidate>
      <div className="view-form-head">
        <h2>{title}</h2>
        <p>{help}</p>
      </div>
      <div className="view-form-body">
        <Input
          id="view-name"
          label="Name"
          value={name}
          maxLength={VIEW_NAME_MAX}
          placeholder="For example: UK, consent pending"
          autoComplete="off"
          status={error ? 'error' : 'default'}
          message={error}
          onChange={(e) => {
            setName(e.target.value)
            setTried(false)
          }}
        />
        <Textarea
          id="view-description"
          label="Description (optional)"
          value={description}
          maxLength={VIEW_DESCRIPTION_MAX}
          rows={2}
          onChange={(e) => setDescription(e.target.value)}
        />
        <ViewContents state={editing?.state ?? views.current} />
      </div>
      <div className="view-form-foot">
        <Button type="button" variant="ghost" onClick={() => close(true)}>
          Cancel
        </Button>
        <Button type="submit">{editing ? 'Save' : 'Create view'}</Button>
      </div>
    </form>,
    document.body,
  )
}

/** Columns listed at first; the rest come with the button under them, as the table has dozens, some with a whole question as the name. */
const COLUMNS_SHOWN = 6

/** What a view keeps, as in Rally: its filters as chips, and its columns one per line, in the table's order. */
function ViewContents({ state }: { state: ViewState }) {
  const [allColumns, setAllColumns] = useState(false)
  const columns = shownColumns(state)
  // One more would take the button's own place
  const more = columns.length > COLUMNS_SHOWN + 1
  const conditions = activeConditions(state.conditions)
  return (
    <>
      <section className="view-part" aria-labelledby="view-filters">
        <h3 id="view-filters">Filters</h3>
        {conditions.length ? (
          <>
            <p>These filters will be applied when this view is open.</p>
            <div className="view-part-chips">
              {conditions.map((c) => (
                <FilterChipText key={c.id + c.prop} condition={c} />
              ))}
            </div>
          </>
        ) : (
          <p>No filters. This view will show everyone.</p>
        )}
      </section>
      {/* Reached with Tab, so the arrow keys can scroll to the last columns */}
      <section className="view-part" aria-labelledby="view-columns" tabIndex={0}>
        <h3 id="view-columns">Columns</h3>
        <p>These columns will appear when this view is open.</p>
        <ul>
          {(more && !allColumns ? columns.slice(0, COLUMNS_SHOWN) : columns).map((c) => (
            <li key={c.id} title={c.label}>{c.label}</li>
          ))}
        </ul>
        {more && (
          <Button type="button" variant="subtle" size="sm" className="view-part-more" aria-expanded={allColumns} onClick={() => setAllColumns(!allColumns)}>
            {allColumns ? 'Show fewer columns' : `Show ${columns.length - COLUMNS_SHOWN} more columns`}
            <Icon name={allColumns ? 'caretUp' : 'caretDown'} small />
          </Button>
        )}
      </section>
    </>
  )
}
