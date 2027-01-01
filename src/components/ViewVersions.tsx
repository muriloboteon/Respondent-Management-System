import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@discuss-ds/ui'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { SavedViewsApi } from '../views/useSavedViews'
import { NO_VIEW_NAME, type SavedView } from '../views/views'
import { FloatingMenu } from './FloatingMenu'
import { Icon, type IconName } from './Icon'
import { VIEWS_ANCHOR, focusButton, useViewLayers, type ViewsListOptions } from './SavedViews'

/**
 * Prototype-only: saved views as in ClickUp, PostHog and Twenty (see prototype/viewsVersion). Each one
 * places these parts in the toolbar its own way (see ListHeader).
 */
interface Props {
  views: SavedViewsApi
  canManage: boolean
}

interface SplitItem {
  label: string
  icon: IconName
  onSelect: () => void
}

/**
 * What saves the table's changes: its main action, and the others behind a caret joined to it. The design
 * system has no split button, so this follows shadcn's Button Group: two of its buttons in a named group,
 * with a separator between them, and its DropdownMenu on the caret.
 */
function SplitButton({ label, menuLabel, items, className, onClick }: { label: string; menuLabel: string; items: SplitItem[]; className?: string; onClick: () => void }) {
  /** An action was picked, and it moves the focus itself (to the form, or to the view's button). */
  const picked = useRef(false)
  return (
    <div className="view-split" role="group" aria-label="Save changes">
      <Button size="sm" className={className} onClick={onClick}>
        {label}
      </Button>
      <span className="view-split-line" aria-hidden="true" />
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button size="sm" className={className} aria-label={menuLabel}>
            <Icon name="caretDown" small />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="view-split-menu"
          aria-label={menuLabel}
          onCloseAutoFocus={(e) => {
            if (picked.current) e.preventDefault()
            picked.current = false
          }}
        >
          {items.map((item) => (
            <DropdownMenuItem
              key={item.label}
              icon={<Icon name={item.icon} />}
              onSelect={() => {
                picked.current = true
                item.onSelect()
              }}
            >
              {item.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

/* ---------- ClickUp ---------- */

/** The "+ View" button, which the form of a new view opens under. */
const ADD_ANCHOR = 'view-add'
const MORE_ANCHOR = 'view-more'
const TAB_MENU_ANCHOR = 'view-tab-menu'
/** Room for the "12 more" button. */
const MORE_W = 96

/** ClickUp: every view is a tab over the toolbar, with "+ View" after them. */
export function useClickUpViews({ views, canManage }: Props) {
  const { layer, openForm, close, askDelete, node } = useViewLayers(views, canManage, { newAnchor: ADD_ANCHOR, align: 'start' })
  const openNew = () => (layer === 'form' ? close() : openForm(null))
  return {
    tabs: (
      <>
        <ViewTabs views={views} canManage={canManage} adding={layer === 'form'} onAdd={openNew} onEdit={openForm} onDelete={askDelete} />
        {node}
      </>
    ),
    /** Before Columns, at the right end of the toolbar, as ClickUp's. */
    save: <ClickUpSave views={views} canManage={canManage} onSaveAsNew={() => openForm(null)} />,
  }
}

function ViewTabs({
  views,
  canManage,
  adding,
  onAdd,
  onEdit,
  onDelete,
}: Props & { adding: boolean; onAdd: () => void; onEdit: (view: SavedView) => void; onDelete: (view: SavedView) => void }) {
  const strip = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const add = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState<'tab' | 'more' | null>(null)
  const active = views.activeView
  const tabs: Array<SavedView | null> = [null, ...views.list]
  const keyOf = (v: SavedView | null) => v?.id ?? 'all'

  /** The tabs that don't fit, which "more" lists. They stay in the page, unseen, so they can be measured. */
  const [over, setOver] = useState('')
  const overKeys = over ? over.split(' ') : []
  const fit = () => {
    if (!strip.current || !list.current) return
    const items = [...list.current.children] as HTMLElement[]
    const widths = items.map((el) => el.offsetWidth)
    let room = strip.current.clientWidth - (add.current ? add.current.offsetWidth + 4 : 0)
    if (widths.reduce((a, b) => a + b, 0) <= room) return setOver('')
    room -= MORE_W
    // The first tab and the open one always show; the others, in order, while there is room
    const kept = new Set(items.flatMap((el, i) => (i === 0 || el.dataset.active !== undefined ? [i] : [])))
    kept.forEach((i) => (room -= widths[i]))
    for (let i = 1; i < items.length; i++) {
      if (kept.has(i)) continue
      if (widths[i] > room) break
      room -= widths[i]
      kept.add(i)
    }
    setOver(items.flatMap((el, i) => (kept.has(i) ? [] : [el.dataset.key!])).join(' '))
  }
  const latestFit = useRef(fit)
  latestFit.current = fit
  // After every render, as names and the open view change; the observer, for the room
  useLayoutEffect(fit)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => latestFit.current())
    observer.observe(strip.current!)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={strip} className="head-band view-tabs" role="group" aria-label="Views">
      <ul ref={list}>
        {tabs.map((v) => {
          const key = keyOf(v)
          const isActive = v?.id === active?.id
          return (
            <li key={key} data-key={key} data-active={isActive ? '' : undefined} className={overKeys.includes(key) ? 'is-over' : undefined}>
              <button
                type="button"
                className="view-tab"
                data-menu-anchor={isActive ? VIEWS_ANCHOR : undefined}
                aria-current={isActive || undefined}
                title={v?.description ?? v?.name}
                onClick={() => {
                  if (!isActive) views.open(v?.id ?? null)
                }}
              >
                <Icon name={v ? 'list' : 'user'} />
                <span>{v?.name ?? NO_VIEW_NAME}</span>
              </button>
              {v && isActive && canManage && (
                <button
                  type="button"
                  className="icon-btn view-tab-menu"
                  data-menu-anchor={TAB_MENU_ANCHOR}
                  aria-haspopup="menu"
                  aria-expanded={open === 'tab'}
                  aria-label={`Actions for ${v.name}`}
                  onClick={() => setOpen(open === 'tab' ? null : 'tab')}
                >
                  <Icon name="dotsHorizontal" />
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {overKeys.length > 0 && (
        <button type="button" className="view-tab" data-menu-anchor={MORE_ANCHOR} aria-haspopup="menu" aria-expanded={open === 'more'} onClick={() => setOpen(open === 'more' ? null : 'more')}>
          {overKeys.length} more
          <Icon name="caretDown" small />
        </button>
      )}
      {canManage && (
        <button ref={add} type="button" className="view-tab view-tab-add" data-menu-anchor={ADD_ANCHOR} aria-haspopup="dialog" aria-expanded={adding} onClick={onAdd}>
          <Icon name="plus" />
          View
        </button>
      )}
      {open === 'tab' && active &&
        createPortal(
          <FloatingMenu
            anchorKey={TAB_MENU_ANCHOR}
            label={`Actions for ${active.name}`}
            align="start"
            items={[
              { label: 'Edit details', icon: 'pencil', onSelect: () => onEdit(active) },
              { label: 'Delete', icon: 'trash', danger: true, separatorBefore: true, onSelect: () => onDelete(active) },
            ]}
            onClose={() => setOpen(null)}
          />,
          document.body,
        )}
      {open === 'more' &&
        createPortal(
          <FloatingMenu
            anchorKey={MORE_ANCHOR}
            label="More views"
            align="start"
            items={tabs.flatMap((v) => (v && overKeys.includes(v.id) ? [{ label: v.name, icon: 'list' as const, onSelect: () => views.open(v.id) }] : []))}
            onClose={() => setOpen(null)}
          />,
          document.body,
        )}
    </div>
  )
}

/** Once the table differs from the open tab: Save, with "Save as new view" and "Discard changes" behind its caret. */
function ClickUpSave({ views, canManage, onSaveAsNew }: Props & { onSaveAsNew: () => void }) {
  const view = views.activeView
  const discard = () => {
    views.reset()
    focusButton()
  }
  if (view && views.edited) {
    if (canManage)
      return (
        <SplitButton
          label="Save"
          menuLabel="More ways to save"
          onClick={() => {
            views.saveChanges()
            focusButton()
          }}
          items={[
            { label: 'Save as new view', icon: 'plus', onSelect: onSaveAsNew },
            { label: 'Discard changes', icon: 'arrowCounterClockwise', onSelect: discard },
          ]}
        />
      )
    return (
      <div className="view-save">
        <Button variant="ghost" size="sm" onClick={discard}>
          Discard changes
        </Button>
      </div>
    )
  }
  // "All respondents" itself can't change, so its filters can only become a new view
  return views.filtered && canManage ? (
    <Button variant="outline" size="sm" onClick={onSaveAsNew}>
      Save as new view
    </Button>
  ) : null
}

/* ---------- PostHog ---------- */

const POSTHOG_LIST: ViewsListOptions = { gear: true, reopens: true, createLabel: 'Create new view…' }

/**
 * PostHog: between the search and the filters, a list with the open view's name, and "Update" beside it
 * once the table changes. Before the first view it is a button that saves the table as one.
 */
export function PostHogViews({ views, canManage }: Props) {
  const { layer, toggleList, openForm, close, node } = useViewLayers(views, canManage, { align: 'start', list: POSTHOG_LIST })
  const view = views.activeView
  const first = views.list.length === 0 && canManage
  return (
    <div className="ph-views">
      <Button
        variant="outline"
        size="sm"
        data-menu-anchor={VIEWS_ANCHOR}
        aria-haspopup="dialog"
        aria-expanded={layer !== null}
        aria-label={first ? undefined : `Views: ${view?.name ?? NO_VIEW_NAME}`}
        title={view?.name}
        onClick={first ? () => (layer ? close() : openForm(null)) : toggleList}
      >
        {first && <Icon name="plus" />}
        <span className="ph-name">{first ? 'Save current view' : (view?.name ?? NO_VIEW_NAME)}</span>
        {!first && <Icon name="caretDown" small />}
      </Button>
      {view && views.edited && canManage && (
        <Button
          variant="outline"
          size="sm"
          title={`Save these changes in “${view.name}” for the whole team`}
          onClick={() => {
            views.saveChanges()
            focusButton()
          }}
        >
          <Icon name="download" />
          <span className="ph-name">Update “{view.name}”</span>
        </Button>
      )}
      {node}
    </div>
  )
}

/* ---------- Twenty ---------- */

const TWENTY_LIST: ViewsListOptions = { grouped: true, createLabel: 'Save as new view', editLabel: 'Edit' }

/**
 * Twenty, the one chosen: the open view's name ("Views" while there is none, so the feature has its name on screen) opens the list, with its actions on each row. It is a button before Columns:
 * Twenty puts it first, as a plain title, but it didn't read as a button and pushed the search and Filters,
 * used the most, away from the filters' row. What to do with changes to the view sits at the end of that row: Reset view, and Update view.
 * Without a view it has Clear filters (`clear`, when there are filters) in Reset view's place, and Save as new view. These buttons are as small as the chips,
 * and filled, so they don't read as more of the toolbar's outline controls right above.
 */
export function useTwentyViews({ views, canManage, clear }: Props & { clear: ReactNode }) {
  const { layer, toggleList, openForm, node } = useViewLayers(views, canManage, { list: TWENTY_LIST })
  const view = views.activeView
  const unsaved = views.edited || views.filtered
  return {
    picker: (
      <>
        <Button
          variant="outline"
          size="sm"
          className="tw-picker"
          data-menu-anchor={VIEWS_ANCHOR}
          aria-haspopup="dialog"
          aria-expanded={layer !== null}
          aria-label={view ? `Views: ${view.name}` : undefined}
          title={view?.description ?? view?.name}
          onClick={toggleList}
        >
          <Icon name="stack" />
          <span className="tw-name">{view?.name ?? 'Views'}</span>
          <Icon name="caretDown" small />
        </Button>
        {node}
      </>
    ),
    /** Null while there is nothing to save or take back. */
    save: unsaved || (!view && clear) ? (
      <div className="view-save filter-row-end">
        {!view && clear}
        {view && (
          <Button
            variant="ghost"
            size="sm"
            className="btn-xs"
            title={`Back to “${view.name}” as it was saved`}
            onClick={() => {
              views.reset()
              focusButton()
            }}
          >
            Reset view
          </Button>
        )}
        {canManage && unsaved &&
          (view ? (
            <SplitButton
              className="btn-xs"
              label="Update view"
              menuLabel="More ways to save"
              onClick={() => {
                views.saveChanges()
                focusButton()
              }}
              items={[{ label: 'Save as new view', icon: 'plus', onSelect: () => openForm(null) }]}
            />
          ) : (
            // Outlined, not filled like Update view: most filters are for a quick look, not to keep
            <Button variant="outline" size="sm" className="btn-xs btn-outline-primary" onClick={() => openForm(null)}>
              Save as new view
            </Button>
          ))}
      </div>
    ) : null,
  }
}
