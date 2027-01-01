import { Button, Calendar, Checkbox, Input } from '@discuss-ds/ui'
import { useLayoutEffect, useRef, useState } from 'react'
import { TODAY, type Respondent } from '@data/respondents'
import { LAST_DAYS, applyCondition, isComplete, type Condition, type Filters } from '../filters/filters'
import { CATEGORY_LABELS, allProperties, getProperty, type PropCategory } from '../filters/properties'
import { useFacet, type FacetProps } from '../filters/useFacet'
import { useDismiss } from '../hooks/useDismiss'
import { Command } from './Command'
import { FacetOperator, OPERATOR_MENU, SEARCH_FROM } from './FilterPanel'
import { anchorFor } from './FloatingMenu'
import { Icon } from './Icon'
import { keepTabInside } from './keepTabInside'

/** `data-menu-anchor` of the Filters button, of each applied filter's chip and of the filter mark in a column header. */
export const FILTERS_ANCHOR = 'filters-button'
/** The "Add filter" button after the chips (the standard toolbar). */
export const ADD_FILTER_ANCHOR = 'add-filter'
const CHIP = 'filter-chip:'
export const filterChipAnchor = (prop: string) => `${CHIP}${prop}`
export const filterMarkAnchor = (columnId: string) => `filter-mark:${columnId}`

export interface FilterPopoverTarget {
  /** What it opens under: the Filters button, a chip or a column header. */
  anchorKey: string
  /** The property to edit; null starts with the list of properties. */
  prop: string | null
  seq: number
}

interface Props {
  target: FilterPopoverTarget
  filters: Filters
  data: readonly Respondent[]
  /** Scales a count in the loaded sample to the whole project, like the other counts. */
  toProject: (sampleCount: number) => number
  onConditionsChange: (conditions: Condition[]) => void
  onClose: () => void
}

/**
 * Prototype version of the filters (?filter=popover): pick a property, then its values, in one
 * popover over the table; a chip's value opens just the values, as the chip itself has the rest
 * (property, operator, ×). Values apply right away.
 * Built like shadcn's faceted filter: a popover around a Command list, or a Calendar for dates.
 * It stays exactly where it opened until it closes, even when chips are added or removed around it.
 */
export function FilterPopover({ target, filters, data, toProject, onConditionsChange, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const { anchorKey } = target
  const [prop, setProp] = useState(target.prop)
  const conditions = filters.conditions
  const property = prop === null ? null : getProperty(prop)
  const condition = conditions.find((c) => c.prop === prop)
  const onSet = (c: Condition) => onConditionsChange(applyCondition(conditions, c))

  const fromChip = anchorKey.startsWith(CHIP)
  // The Filters button, a chip's value and a header's filter mark close it on a second click, and the chip's operator changes under it;
  // a press on a column header is a press outside.
  const layer = `.filter-pop, ${OPERATOR_MENU}`
  const own = fromChip ? `[data-filter-chip="${CSS.escape(anchorKey.slice(CHIP.length))}"]` : `[data-menu-anchor="${CSS.escape(anchorKey)}"]`
  const fromColumn = anchorKey.startsWith('col:')
  const inside = fromColumn ? layer : `${layer}, ${own}`
  /** Closed from the keyboard: the focus goes back to what it opened from. */
  const closeToAnchor = () => {
    onClose()
    // The chip it opened from may be gone by now (its last value was unticked).
    requestAnimationFrame(() => (anchorFor(anchorKey) ?? anchorFor(FILTERS_ANCHOR))?.focus())
  }
  useDismiss(true, inside, (reason) => (reason === 'escape' ? closeToAnchor() : onClose()))

  // Placed once, from where the anchor was when it opened; only a window resize moves it back into view.
  // Under a column header it lines up with the end of the ⋮ button, as the column menu it takes the place of.
  useLayoutEffect(() => {
    const layer = ref.current
    const anchor = anchorFor(anchorKey)
    if (!layer || !anchor) return
    const a = anchor.getBoundingClientRect()
    const place = () => {
      const top = a.bottom + 4
      const left = fromColumn ? a.right - layer.offsetWidth : a.left
      layer.style.left = `${Math.max(8, Math.min(left, document.documentElement.clientWidth - layer.offsetWidth - 8))}px`
      layer.style.top = `${top}px`
      layer.style.maxHeight = `${Math.min(480, window.innerHeight - top - 8)}px`
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [anchorKey, fromColumn])

  /** The list of properties was left with a click, not from the keyboard. */
  const byPointer = useRef(false)
  // Each step starts on its search, its field or its list; a calendar starts on the popover itself.
  useLayoutEffect(() => {
    const start = ref.current?.querySelector<HTMLElement>('.cmd-search input, .cmd-list[tabindex="0"], .filter-pop-field input')
    ;(start ?? ref.current)?.focus({ preventScroll: true })
  }, [prop])

  return (
    <div ref={ref} id="filter-popover" className="filter-pop" tabIndex={-1} role="dialog" aria-label={property ? `Filter by ${property.label}` : 'Add a filter'} onKeyDown={keepTabInside}>
      {property ? (
        <>
          {!fromChip && (
            <div className="filter-pop-head">
              {target.prop === null && (
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Back to properties" title="Back" onClick={() => setProp(null)}>
                  <Icon name="arrowLeft" />
                </Button>
              )}
              <span className="filter-pop-title" title={property.label}>{property.label}</span>
              <FacetOperator prop={property} condition={condition} onSet={onSet} />
            </div>
          )}
          <FacetValues
            key={property.id}
            prop={property}
            condition={condition}
            filters={filters}
            data={data}
            toProject={toProject}
            onSet={onSet}
            highlightFirst={target.prop === null && !byPointer.current}
            onDone={closeToAnchor}
          />
        </>
      ) : (
        <PropertyList
          conditions={conditions}
          onPick={(id, pointer) => {
            byPointer.current = pointer
            setProp(id)
          }}
        />
      )}
    </div>
  )
}

const fmt = (n: number) => n.toLocaleString('en-US')

/** The first step: every property, grouped and searchable. The ones that filter already are marked. */
function PropertyList({ conditions, onPick }: { conditions: Condition[]; onPick: (prop: string, pointer: boolean) => void }) {
  const filtered = new Set(conditions.filter(isComplete).map((c) => c.prop))
  const groups = (Object.keys(CATEGORY_LABELS) as PropCategory[]).map((cat) => ({
    id: cat,
    label: CATEGORY_LABELS[cat],
    // The table's own columns come first and need no name ("Respondent" would sit right over the Respondent column)
    heading: cat !== 'respondent',
    options: allProperties()
      .filter((p) => p.category === cat)
      .map((p) => ({
        id: p.id,
        label: p.label,
        end: (
          <>
            {filtered.has(p.id) && <span className="fpanel-badge is-dot"><span className="sr-only">Filtered</span></span>}
            <Icon name="caretRight" />
          </>
        ),
      })),
  }))
  return <Command label="Properties" search="Filter by…" groups={groups} onPick={onPick} />
}

/** The second step: the property's values as a Command list, a calendar or a text field. Changes apply right away. */
function FacetValues({ highlightFirst, onDone, ...facet }: FacetProps & { highlightFirst: boolean; onDone: () => void }) {
  const { prop } = facet
  const { draft, set, toggle, countFor, order } = useFacet(facet)

  if (draft.mode === 'not_set') return <p className="cmd-empty">Respondents with no value</p>

  if (prop.type === 'text') {
    return (
      <div className="filter-pop-field">
        <Input
          size="sm"
          type="text"
          aria-label={`${prop.label} text`}
          placeholder="Type a value…"
          value={draft.values[0] ?? ''}
          onChange={(e) => set([e.target.value])}
          // The text already filters as it's typed, so Enter only says it's done.
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.repeat || e.nativeEvent.isComposing) return
            e.preventDefault()
            onDone()
          }}
        />
      </div>
    )
  }

  if (prop.type === 'date' && draft.mode !== 'in_last') return <DateValues mode={draft.mode} values={draft.values} onChange={set} />

  // "In the last" keeps one choice, with a check; the other lists tick as many as needed.
  const one = prop.type === 'date'
  const options = (one ? LAST_DAYS : order).map(([v, text]) => {
    const checked = draft.values.includes(v)
    // Values no respondent has (with the other filters) stay pickable, but read as empty.
    const n = countFor(v)
    return {
      id: v,
      label: text,
      checked,
      muted: n === 0,
      start: one ? (
        <span className="cmd-check">{checked && <Icon name="check" />}</span>
      ) : (
        // Only shows the state: the row is the option, and takes the click and the keys
        <Checkbox className="cmd-box" checked={checked} tabIndex={-1} aria-hidden="true" />
      ),
      end: <span className="cmd-count">{fmt(n)}</span>,
    }
  })
  return (
    <Command
      label={`${prop.label} values`}
      search={options.length > SEARCH_FROM ? 'Search…' : undefined}
      groups={[{ id: 'values', label: prop.label, options }]}
      multiple={!one}
      highlightFirst={highlightFirst}
      onPick={(v) => (one ? set([v]) : toggle(v))}
    />
  )
}

const toDate = (iso: string | undefined) => (iso ? new Date(`${iso}T00:00:00`) : undefined)
const toIso = (d: Date | undefined) =>
  d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''

/** A day for "before" and "after", a range for "between"; each click applies. */
function DateValues({ mode, values, onChange }: { mode: Condition['mode']; values: string[]; onChange: (values: string[]) => void }) {
  const from = toDate(values[0])
  const to = toDate(values[1])
  const shared = { className: 'filter-pop-calendar', captionLayout: 'label', today: toDate(TODAY), defaultMonth: from ?? toDate(TODAY) } as const
  return mode === 'between' ? (
    <Calendar
      {...shared}
      mode="range"
      selected={{ from, to }}
      classNames={{ range_middle: 'cal-middle' }}
      onSelect={(range) => onChange([toIso(range?.from), toIso(range?.to)])}
    />
  ) : (
    <Calendar {...shared} mode="single" selected={from} onSelect={(day) => onChange([toIso(day)])} />
  )
}
