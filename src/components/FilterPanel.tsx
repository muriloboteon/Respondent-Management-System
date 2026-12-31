import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactElement, type Ref } from 'react'
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Input,
  RadioGroup,
  RadioGroupItem,
  SearchBar,
} from '@discuss-ds/ui'
import { useDismiss } from '../hooks/useDismiss'
import type { Respondent } from '@data/respondents'
import {
  LAST_DAYS,
  activeConditions,
  applyCondition,
  isComplete,
  modesFor,
  withMode,
  type Condition,
  type Filters,
  type Mode,
} from '../filters/filters'
import { draftOf, useFacet, type FacetProps } from '../filters/useFacet'
import { CATEGORY_LABELS, allProperties, getProperty, hasProperty, type PropCategory, type PropertyDef } from '../filters/properties'
import { Checkbox } from './Checkbox'
import { closeOnEscape } from './closeOnEscape'
import { Icon } from './Icon'
import { openedByPointer } from './menuFocus'
import { PanelResize } from './PanelResize'

/** The filters drawer takes the detail panel's place; its own width, within these limits. */
export const FILTER_DEFAULT_W = 340
export const FILTER_MIN_W = 300
export const FILTER_MAX_W = 560

/** Value lists longer than this show only this many until "Show more". */
const LIST_LIMIT = 8
/** Lists longer than this get a search field, here and in the popover version: names are quicker to type than to scan. */
export const SEARCH_FROM = 5

const fmt = (n: number) => n.toLocaleString('en-US')

/** The operator's menu: it sits outside the filter popover in the page, so the popover counts it as inside. */
export const OPERATOR_MENU = '.fp-op-menu'

/**
 * How a property is compared ("is", "is not", "contains"…): a quiet button that opens the DS menu.
 * A filter's chip brings its own button (`trigger`) and says where the focus goes after a choice.
 */
export function FacetOperator({ prop, condition, onSet, trigger, onCloseAutoFocus }: Pick<FacetProps, 'prop' | 'condition' | 'onSet'> & {
  trigger?: ReactElement
  onCloseAutoFocus?: (e: Event) => void
}) {
  const [open, setOpen] = useState(false)
  // Escape closes only this menu, not the popover or panel under it.
  useDismiss(open, `${OPERATOR_MENU}, .fp-op, .chip-op`, () => setOpen(false))
  const modes = modesFor(prop)
  if (modes.length < 2) return null
  const draft = draftOf(prop, condition)
  // Switching to "in the last" waits for a choice instead of picking 30 days.
  const change = (m: Mode) => {
    const next = withMode(draft, m)
    onSet(m === 'in_last' && draft.mode !== 'in_last' ? { ...next, values: [] } : next)
  }
  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        {trigger ?? (
          <Button type="button" variant="ghost" size="sm" className="fp-op" aria-label={`${prop.label}: ${modes.find(([m]) => m === draft.mode)?.[1]}. Change match`}>
            {modes.find(([m]) => m === draft.mode)?.[1]}
            <Icon name="caretDown" small />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="fp-op-menu" style={{ zIndex: 66 }} onCloseAutoFocus={onCloseAutoFocus}>
        <DropdownMenuRadioGroup value={draft.mode} onValueChange={(m) => change(m as Mode)}>
          {modes.map(([m, text]) => <DropdownMenuRadioItem key={m} value={m}>{text}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** One property's values. Every change applies straight away, so the table follows along. */
function Facet(props: FacetProps) {
  const { prop, condition, onSet } = props
  const [query, setQuery] = useState('')
  const { draft, set, toggle, countFor, order } = useFacet(props)
  const operator = <FacetOperator prop={prop} condition={condition} onSet={onSet} />
  /** Long lists show their first values until "Show more". */
  const [showAll, setShowAll] = useState(false)

  // "is not set" needs no value.
  if (draft.mode === 'not_set') return operator

  if (prop.type === 'text') {
    return (
      <>
        {operator}
        <Input
          size="sm"
          type="text"
          aria-label={`${prop.label} text`}
          placeholder="Type a value…"
          value={draft.values[0] ?? ''}
          onChange={(e) => set([e.target.value])}
        />
      </>
    )
  }

  if (prop.type === 'date') {
    const date = (i: number, label: string) => (
      <Input
        size="sm"
        type="date"
        aria-label={label}
        value={draft.values[i] ?? ''}
        onChange={(e) => set(draft.values.map((v, j) => (j === i ? e.target.value : v)))}
      />
    )
    return (
      <>
        {operator}
        {draft.mode === 'in_last' ? (
          <RadioGroup className="fpanel-values" aria-label={`${prop.label}: in the last`} value={draft.values[0] ?? ''} onValueChange={(v) => set([v])}>
            {LAST_DAYS.map(([v, text]) => {
              const n = countFor(v)
              return (
                <label key={v} className={n ? 'fp-row' : 'fp-row is-zero'}>
                  <RadioGroupItem value={v} />
                  <span className="fp-value-name">{text}</span>
                  <span className="fp-count">{fmt(n)}</span>
                </label>
              )
            })}
          </RadioGroup>
        ) : draft.mode === 'between' ? (
          <div className="fp-dates is-range">
            <span aria-hidden="true">From</span>
            {date(0, `${prop.label} from`)}
            <span aria-hidden="true">To</span>
            {date(1, `${prop.label} to`)}
          </div>
        ) : (
          <div className="fp-dates">{date(0, `${prop.label} date`)}</div>
        )}
      </>
    )
  }

  // Lists and yes / no: tick the values to keep, or to leave out with "is not".
  const q = query.trim().toLowerCase()
  const matching = order.filter(([, text]) => text.toLowerCase().includes(q))
  // Searching shows every match; otherwise a long list stops at LIST_LIMIT.
  // (one or two left over are shown too: the link would take as much room).
  const shown = q || showAll || matching.length <= LIST_LIMIT + 2 ? matching : matching.slice(0, LIST_LIMIT)
  const more = matching.length - shown.length
  return (
    <>
      {operator}
      {order.length > SEARCH_FROM && (
        <SearchBar
          className="search-bar-sm"
          size="sm"
          aria-label={`Search ${prop.label} values`}
          placeholder="Search…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          // Escape clears the search first, then closes the panel.
          onKeyDown={(e) => {
            if (e.key !== 'Escape' || !query) return
            e.stopPropagation()
            setQuery('')
          }}
        />
      )}
      <div className="fpanel-values" role="group" aria-label={`${prop.label} values`}>
        {shown.map(([v, text]) => {
          // Values no respondent has (with the other filters) stay pickable, but read as empty.
          const n = countFor(v)
          return (
            <label key={v} className={n ? 'fp-row' : 'fp-row is-zero'}>
              <Checkbox checked={draft.values.includes(v)} onCheckedChange={() => toggle(v)} />
              {/* Long names wrap to two lines, then end in an ellipsis; the tooltip has all of it */}
              <span className="fp-value-name" title={text}>{text}</span>
              <span className="fp-count">{fmt(n)}</span>
            </label>
          )
        })}
        {!shown.length && <p className="fp-picker-empty">No values match “{query}”.</p>}
      </div>
      {more > 0 && (
        <button type="button" className="btn-link fpanel-more" onClick={() => setShowAll(true)}>
          Show {more} more
        </button>
      )}
      {showAll && !q && matching.length > LIST_LIMIT + 2 && (
        <button type="button" className="btn-link fpanel-more" onClick={() => setShowAll(false)}>
          Show less
        </button>
      )}
    </>
  )
}

interface Props {
  filters: Filters
  /** The loaded respondents. */
  data: readonly Respondent[]
  /** Scales a count in the loaded sample to the whole project, like the other counts. */
  toProject: (sampleCount: number) => number
  /** True when the docked drawer can be resized. */
  resizable: boolean
  width: number
  onWidthChange: (width: number) => void
  /** A property to open and scroll to (from a chip or a column's "Filter…"); a new `seq` asks again. */
  focus: { prop: string | null; seq: number }
  closeRef: Ref<HTMLButtonElement>
  onConditionsChange: (conditions: Condition[]) => void
  onClose: () => void
}

/** The "Add a filter" list shows this many rows before it scrolls. */
const PICKER_ROWS = 8

/**
 * The filters drawer, in the detail panel's place, with progressive disclosure. It shows only what
 * filters now. New filters come from an "Add a filter…" field at the top, which opens a short,
 * searchable list right under it. A picked property joins the
 * top of the list, open, ready for its values; ticking a value filters the table right away.
 */
export function FilterPanel({ filters, data, toProject, resizable, width, onWidthChange, focus, closeRef, onConditionsChange, onClose }: Props) {
  const conditions = filters.conditions
  const scrollRef = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  /** Properties added in this drawer (newest first) that may not filter yet. */
  const [added, setAdded] = useState<string[]>(() => (focus.prop ? [focus.prop] : []))
  // Every filter starts open; a section closes only when its header is clicked.
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () => new Set([...conditions.map((c) => c.prop), ...(focus.prop ? [focus.prop] : [])]),
  )
  const [query, setQuery] = useState('')
  const [listOpen, setListOpen] = useState(false)
  const [active, setActive] = useState(0)

  // Newly added properties first, then the others that filter (in the order they were applied).
  // A custom column deleted while the drawer is open takes its section away.
  const shownIds = [...new Set([...added, ...conditions.map((c) => c.prop)])].filter(hasProperty)
  const shown = shownIds.map(getProperty)
  const shownSet = new Set(shownIds)
  const activeCount = activeConditions(conditions).length

  /** Shows a property at the top of the list, open, and moves focus to it; the others stay as they are. */
  const addProperty = (prop: string) => {
    setQuery('')
    setListOpen(false)
    setAdded((cur) => [prop, ...cur.filter((x) => x !== prop)])
    setOpen((cur) => new Set([...cur, prop]))
    requestAnimationFrame(() => {
      const head = scrollRef.current?.querySelector<HTMLElement>(`[data-facet="${prop}"]`)
      head?.scrollIntoView({ block: 'nearest' })
      head?.focus({ preventScroll: true })
    })
  }
  // Opened on a property (a chip, or a column's "Filter…"): it shows at the top, open. Opened from the
  // Filters button with the keyboard, it starts on "Add a filter".
  useEffect(() => {
    if (focus.prop) addProperty(focus.prop)
    else if (!openedByPointer()) input.current?.focus()
  }, [focus.seq])

  const toggle = (id: string) =>
    setOpen((cur) => {
      const next = new Set(cur)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  // Removing a filter takes its section away, so focus moves to the "Add a filter" field.
  const remove = (id: string) => {
    onConditionsChange(conditions.filter((c) => c.prop !== id))
    setAdded((cur) => cur.filter((x) => x !== id))
    input.current?.focus()
  }

  // The "Add a filter" list: properties not shown yet, matching the typed text, grouped.
  const q = query.trim().toLowerCase()
  const choices = allProperties().filter((p) => !shownSet.has(p.id) && p.label.toLowerCase().includes(q))
  const groups = (Object.keys(CATEGORY_LABELS) as PropCategory[])
    .map((cat) => [cat, choices.filter((p) => p.category === cat)] as const)
    .filter(([, list]) => list.length > 0)
  const ordered = groups.flatMap(([, list]) => list)
  const activeId = ordered[Math.min(active, ordered.length - 1)]?.id
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setListOpen(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (Math.min(i, ordered.length - 1) + step + ordered.length) % Math.max(ordered.length, 1))
    } else if (e.key === 'Enter' && listOpen && activeId) {
      e.preventDefault()
      addProperty(activeId)
    } else if (e.key === 'Escape' && (listOpen || query)) {
      // Escape closes the list first, then the drawer.
      e.stopPropagation()
      setQuery('')
      setListOpen(false)
    }
  }
  // Keep the highlighted row in view while moving with the arrow keys.
  useEffect(() => {
    if (listOpen && activeId) document.getElementById(`fpanel-opt-${activeId}`)?.scrollIntoView({ block: 'nearest' })
  }, [activeId, listOpen])

  const section = (p: PropertyDef) => {
    const condition = conditions.find((c) => c.prop === p.id)
    const isOpen = open.has(p.id)
    // A filtered section says so even when closed: how many values are ticked, or a dot for text and dates.
    const isList = p.type !== 'text' && p.type !== 'date'
    const filtered = condition !== undefined && isComplete(condition)
    return (
      <div key={p.id} className="fpanel-section">
        <div className="fpanel-section-row">
          <button
            type="button"
            className="fpanel-section-head"
            data-facet={p.id}
            aria-expanded={isOpen}
            aria-controls={`facet-${p.id}`}
            onClick={() => toggle(p.id)}
          >
            <Icon name="caretDown" small />
            <span className="fpanel-label" title={p.label}>{p.label}</span>
            {filtered && (
              <span className={isList ? 'fpanel-badge' : 'fpanel-badge is-dot'}>
                {isList && condition.values.length}
                <span className="sr-only">{isList ? ' selected' : 'Filtered'}</span>
              </span>
            )}
          </button>
          <button type="button" className="icon-btn fpanel-remove" aria-label={`Remove filter: ${p.label}`} title="Remove filter" onClick={() => remove(p.id)}>
            <Icon name="x" small />
          </button>
        </div>
        {isOpen && (
          <div className="fpanel-body" id={`facet-${p.id}`}>
            <Facet
              prop={p}
              condition={condition}
              filters={filters}
              data={data}
              toProject={toProject}
              onSet={(c) => onConditionsChange(applyCondition(conditions, c))}
            />
          </div>
        )}
      </div>
    )
  }

  return (
    <aside
      id="filter-panel"
      className="detail filter-panel"
      aria-labelledby="filters-h"
      onKeyDown={closeOnEscape(onClose)}
    >
      {resizable && (
        <PanelResize label="Resize filters panel" width={width} min={FILTER_MIN_W} max={FILTER_MAX_W} onWidthChange={onWidthChange} />
      )}
      <div className="detail-bar">
        <span className="detail-kind" id="filters-h">
          <Icon name="funnelSimple" />
          Filters
          {/* As many as the chips above the table */}
          {activeCount > 0 && (
            <span className="filter-count">
              {activeCount}
              <span className="sr-only"> applied</span>
            </span>
          )}
        </span>
        <span className="detail-bar-actions">
          <Button ref={closeRef} type="button" variant="ghost" size="icon-sm" aria-label="Close filters" title="Close" onClick={onClose}>
            <Icon name="x" />
          </Button>
        </span>
      </div>

      {/* Adding a filter: a field that opens a short list right under it */}
      <div className="fpanel-adder">
        <div className="fpanel-combo">
          <label className="field field-sm">
            <Icon name="plus" />
            <span className="sr-only">Add a filter</span>
            <input
              ref={input}
              type="text"
              role="combobox"
              aria-expanded={listOpen}
              aria-controls="fpanel-options"
              aria-activedescendant={listOpen && activeId ? `fpanel-opt-${activeId}` : undefined}
              aria-autocomplete="list"
              placeholder="Add a filter…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
                setListOpen(true)
              }}
              // Opens on a click, typing or the arrow keys, not on focus: focus lands here after removing a filter.
              onClick={() => setListOpen(true)}
              onBlur={() => setListOpen(false)}
              onKeyDown={onKeyDown}
            />
            <Icon name="caretDown" small />
          </label>
          {listOpen && (
            <div className="fpanel-options" id="fpanel-options" role="listbox" aria-label="Properties" style={{ '--rows': PICKER_ROWS } as CSSProperties}>
              {groups.map(([cat, list]) => (
                <div key={cat} role="group" aria-label={CATEGORY_LABELS[cat]}>
                  <p className="fpanel-options-heading">{CATEGORY_LABELS[cat]}</p>
                  {list.map((p) => (
                    <div
                      key={p.id}
                      id={`fpanel-opt-${p.id}`}
                      role="option"
                      aria-selected={p.id === activeId}
                      className="fpanel-option"
                      title={p.label}
                      // Keep focus in the field, so picking doesn't count as leaving it.
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActive(ordered.indexOf(p))}
                      onClick={() => addProperty(p.id)}
                    >
                      {p.label}
                    </div>
                  ))}
                </div>
              ))}
              {!ordered.length && <p className="fpanel-options-empty">No properties match “{query.trim()}”.</p>}
            </div>
          )}
        </div>
      </div>

      <div className="detail-scroll" ref={scrollRef}>
        {shown.length > 0 ? (
          shown.map(section)
        ) : (
          <div className="fpanel-empty-state">
            <p className="fpanel-empty-title">No filters yet</p>
            <p>Add a filter above to narrow the list.</p>
          </div>
        )}
      </div>
    </aside>
  )
}
