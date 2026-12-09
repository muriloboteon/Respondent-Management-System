import { useEffect, useId, useRef, useState } from 'react'
import { CaretDown, CaretRight, Check } from '@phosphor-icons/react'
import {
  Badge,
  Button,
  EditableTag,
  Input,
  Label,
  RadioGroup,
  RadioGroupFieldItem,
  SearchBar,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TabItem,
  TabNavigation,
  Tabs,
  TabsContent,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@discuss-ds/ui'
import type { SegmentKey, SegmentValues } from '@data/respondents'
import {
  CRITERIA_SEGMENTS,
  OTHER_SEGMENTS,
  audienceLabel,
  criteriaEntries,
  otherEntries,
  toggleOther,
  valueLabel,
  type OtherValues,
} from '../../audience/model'
import { optionsOf, segmentName, toggleValue, valuesText } from '../../audience/segments/shared'
import { useProjectAudiences } from '../../audience/store'
import { Icon } from '../../components/Icon'
import { useTruncated } from '../../hooks/useTruncated'

/*
 * The study builder's Criteria card (Audience tab). Started as a copy of the audience profile
 * editor's Criteria card (audience/AudienceEditorPage.tsx), kept apart so each screen can change on
 * its own. It shares that card's styles (the ae-* classes in audience.css).
 */

/** Where the study's criteria come from: one of the project's audience profiles, or picked here. */
export type CriteriaSource = 'profile' | 'custom'
const isSource = (v: string): v is CriteriaSource => v === 'profile' || v === 'custom'

/**
 * What the study's audience is picked by: the org's segments, and its segments of another type.
 * With a profile, `criteria` and `otherCriteria` are a copy of the profile's (quotas read them).
 */
export type StudyCriteriaValue = {
  source: CriteriaSource | null
  profileId: string | null
  criteria: SegmentValues
  otherCriteria: OtherValues
}
export const blankStudyCriteria = (): StudyCriteriaValue => ({ source: null, profileId: null, criteria: {}, otherCriteria: {} })

/** Demographics first in the order a recruiter thinks of them; any other demographic segment after them. */
const DEMOGRAPHIC_ORDER: SegmentKey[] = ['gender', 'age', 'country', 'zone', 'environment', 'income', 'education', 'employment', 'household', 'ethnicity']
const keysOf = (type: 'Demographic' | 'Behavioral') => CRITERIA_SEGMENTS.filter((s) => s.type === type).map((s) => s.key)
const byOrder = (keys: SegmentKey[]) => [
  ...DEMOGRAPHIC_ORDER.filter((k) => keys.includes(k)),
  ...keys.filter((k) => !DEMOGRAPHIC_ORDER.includes(k)),
]
/** The org's segments by type. "Others" (segments of another type) is added by the browser. */
const SEGMENT_GROUPS = [
  { title: 'Demographics', keys: byOrder(keysOf('Demographic')) },
  { title: 'Behavioral', keys: keysOf('Behavioral') },
].filter((g) => g.keys.length > 0)

/** Segments with more options than this (countries) get a dropdown field instead of chips. */
const LONG_LIST = 12

const norm = (s: string) => s.toLocaleLowerCase().trim()

export function StudyCriteria({ value, onChange }: {
  value: StudyCriteriaValue
  onChange: (next: StudyCriteriaValue) => void
}) {
  const [tab, setTab] = useState<'search' | 'ai'>('search')
  const profiles = useProjectAudiences()
  const profile = profiles.find((a) => a.id === value.profileId)
  const pickId = useId()

  /** Copies a profile's criteria into the study (none while no profile is picked). */
  const applyProfile = (id: string | null) => {
    const p = profiles.find((a) => a.id === id)
    onChange({ source: 'profile', profileId: p ? p.id : null, criteria: p?.criteria ?? {}, otherCriteria: p?.otherCriteria ?? {} })
  }

  return (
    <section className="card ae-card" aria-labelledby="study-criteria-h">
      <div className="ae-card-head">
        <h2 id="study-criteria-h" className="ae-card-title">Criteria</h2>
        <p className="ae-card-help">Choose who you want to talk to.</p>
      </div>
      <RadioGroup
        aria-labelledby="study-criteria-h"
        value={value.source ?? ''}
        onValueChange={(v) => {
          if (!isSource(v)) return
          // Back to a profile: its criteria again. To custom: start from what is there, to adjust it.
          if (v === 'profile') applyProfile(value.profileId)
          else onChange({ ...value, source: 'custom' })
        }}
        className="rq-methods"
      >
        <RadioGroupFieldItem
          value="profile"
          label="Use an audience profile"
          description={profiles.length > 0 ? "Start from one of this project's profiles." : 'This project has no audience profiles yet.'}
          disabled={profiles.length === 0}
        />
        <RadioGroupFieldItem value="custom" label="Set criteria for this study" description="Pick segments just for this study." />
      </RadioGroup>

      {value.source === 'profile' && (
        <div className="sc-pick">
          <Label htmlFor={pickId}>Audience profile</Label>
          <Select value={profile?.id} onValueChange={applyProfile}>
            <SelectTrigger id={pickId}>
              <SelectValue placeholder="Select a profile" />
            </SelectTrigger>
            <SelectContent>
              {profiles.map((a) => (
                <SelectItem key={a.id} value={a.id}>{audienceLabel(a)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {profile && <ProfileCriteria criteria={value.criteria} otherCriteria={value.otherCriteria} />}
        </div>
      )}

      {value.source === 'custom' && (
        <Tabs value={tab} onValueChange={(v) => setTab(v === 'ai' ? 'ai' : 'search')}>
          <TabNavigation variant="underline" className="ae-tabs" aria-label="Ways to add criteria">
            <TabItem value="search">Search</TabItem>
            <TabItem value="ai">
              <Icon name="sparkle" small />
              Find with AI
            </TabItem>
          </TabNavigation>
          <TabsContent value="search" className="ae-tab-panel">
            <SegmentBrowser
              criteria={value.criteria}
              onChange={(criteria) => onChange({ ...value, criteria })}
              otherCriteria={value.otherCriteria}
              onOtherChange={(otherCriteria) => onChange({ ...value, otherCriteria })}
            />
          </TabsContent>
          <TabsContent value="ai" className="ae-tab-panel">
            {/* Not built for the study yet: same state as in the audience profile editor */}
            <div className="ae-ai">
              <p className="ae-card-help">Suggests segments from your research goal; nothing is added until you say so.</p>
              <div>
                <Button variant="outline" disabled>
                  <Icon name="sparkle" small />
                  Not implemented yet
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </section>
  )
}

/** The picked profile's criteria, as read-only tags. */
function ProfileCriteria({ criteria, otherCriteria }: { criteria: SegmentValues; otherCriteria: OtherValues }) {
  const tags = [
    ...criteriaEntries(criteria).map(([key, values]) => `${segmentName(key)}: ${valuesText(key, values)}`),
    ...otherEntries(otherCriteria).map(([def, values]) => `${def.label}: ${values.join(', ')}`),
  ]
  return tags.length > 0 ? (
    <ul className="sc-tags" aria-label="Profile criteria">
      {tags.map((t) => <li key={t}><Badge type="secondary">{t}</Badge></li>)}
    </ul>
  ) : (
    <p className="ae-card-help">This profile has no segments yet.</p>
  )
}

/* ---------- Search: every segment, grouped, as rows that open ---------- */

function SegmentBrowser({ criteria, onChange, otherCriteria, onOtherChange }: {
  criteria: SegmentValues
  onChange: (next: SegmentValues) => void
  /** Picks in the org's segments of another type (OTHER_SEGMENTS): listed under Others. */
  otherCriteria: OtherValues
  onOtherChange: (next: OtherValues) => void
}) {
  const [query, setQuery] = useState('')
  // Rows the user opened or closed (by segment key); the others are open when they have a pick
  const [opened, setOpened] = useState<Record<string, boolean>>({})
  const q = norm(query)

  // A segment shows when its name matches (with all its values) or some of its values match (just those)
  const groups = SEGMENT_GROUPS.map((g) => ({
    title: g.title,
    rows: g.keys.flatMap((key) => {
      if (!q || norm(segmentName(key)).includes(q)) return [{ key, options: optionsOf(key), byValue: false }]
      const options = optionsOf(key).filter((o) => norm(valueLabel(key, o)).includes(q))
      return options.length > 0 ? [{ key, options, byValue: true }] : []
    }),
  })).filter((g) => g.rows.length > 0)
  const otherRows = OTHER_SEGMENTS.flatMap((def) => {
    if (!q || norm(def.label).includes(q)) return [{ def, options: def.options, byValue: false }]
    const options = def.options.filter((o) => norm(o).includes(q))
    return options.length > 0 ? [{ def, options, byValue: true }] : []
  })

  return (
    <div className="ae-browser">
      <SearchBar
        className="ae-search"
        value={query}
        placeholder="Type to filter segments"
        aria-label="Filter segments"
        clearLabel="Clear filter"
        onChange={(e) => setQuery(e.target.value)}
        onClear={() => setQuery('')}
      />
      {groups.length === 0 && otherRows.length === 0 ? (
        <p className="ae-empty">No segments or values match “{query.trim()}”.</p>
      ) : (
        groups.map((g) => (
          <section key={g.title} className="ae-group" aria-label={g.title}>
            <h3 className="ae-group-title">{g.title}</h3>
            <ul className="ae-rows">
              {g.rows.map(({ key, options, byValue }) => {
                const picked = criteria[key] ?? []
                // A search by value opens the rows it found
                const open = byValue || (opened[key] ?? picked.length > 0)
                return (
                  <SegmentRow
                    key={key}
                    name={segmentName(key)}
                    options={options}
                    long={optionsOf(key).length > LONG_LIST}
                    labelOf={(v) => valueLabel(key, v)}
                    picked={picked}
                    open={open}
                    onToggle={() => setOpened((o) => ({ ...o, [key]: !open }))}
                    onToggleValue={(v) => onChange(toggleValue(criteria, key, v))}
                    onClear={() => onChange({ ...criteria, [key]: [] })}
                  />
                )
              })}
            </ul>
          </section>
        ))
      )}
      {otherRows.length > 0 && (
        <section className="ae-group" aria-label="Others">
          <h3 className="ae-group-title">Others</h3>
          <ul className="ae-rows">
            {otherRows.map(({ def, options, byValue }) => {
              const picked = otherCriteria[def.key] ?? []
              const id = `other:${def.key}`
              const open = byValue || (opened[id] ?? picked.length > 0)
              return (
                <SegmentRow
                  key={id}
                  name={def.label}
                  options={options}
                  long={def.options.length > LONG_LIST}
                  labelOf={(v) => v}
                  picked={picked}
                  open={open}
                  onToggle={() => setOpened((o) => ({ ...o, [id]: !open }))}
                  onToggleValue={(v) => onOtherChange(toggleOther(otherCriteria, def.key, v))}
                  onClear={() => onOtherChange({ ...otherCriteria, [def.key]: [] })}
                />
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}

function SegmentRow({ name, options, long, labelOf, picked, open, onToggle, onToggleValue, onClear }: {
  name: string
  /** The values to show (all of them, or the ones a search found). */
  options: readonly string[]
  /** A long list (countries): a dropdown field instead of chips. */
  long: boolean
  labelOf: (value: string) => string
  picked: readonly string[]
  open: boolean
  onToggle: () => void
  onToggleValue: (value: string) => void
  /** "Any": nothing picked in the segment. */
  onClear: () => void
}) {
  const panelId = useId()

  return (
    <li className={`ae-row${open ? ' is-open' : ''}`}>
      <h4 className="ae-row-head">
        <button type="button" className="ae-row-trigger" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
          <RowName name={name} />
          {picked.length > 0 && <Badge type="secondary">{picked.length} selected</Badge>}
          {open ? <CaretDown size={16} aria-hidden="true" className="ae-row-caret" /> : <CaretRight size={16} aria-hidden="true" className="ae-row-caret" />}
        </button>
      </h4>
      {open && (
        <div id={panelId} className="ae-row-panel">
          {long ? (
            <LongValues labelOf={labelOf} name={name} options={options} picked={picked} onToggle={onToggleValue} />
          ) : (
            <div className="ae-chips" role="group" aria-label={name}>
              {/* "Any" is the segment with nothing picked: everyone counts */}
              <ValueChip pressed={picked.length === 0} onClick={onClear}>Any</ValueChip>
              {options.map((o) => (
                <ValueChip key={o} pressed={picked.includes(o)} onClick={() => onToggleValue(o)}>
                  {labelOf(o)}
                </ValueChip>
              ))}
            </div>
          )}
        </div>
      )}
    </li>
  )
}

/**
 * A long list (countries): always a dropdown field. Type to narrow it, pick from the list (several
 * at once; it stays open), and the picks show as removable tags above the field.
 * Keyboard: arrows move through the list, Enter picks or unpicks, Escape closes.
 */
function LongValues({ labelOf, name, options, picked, onToggle }: {
  labelOf: (value: string) => string
  name: string
  options: readonly string[]
  picked: readonly string[]
  onToggle: (v: string) => void
}) {
  const [filter, setFilter] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const listId = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const lower = name.toLocaleLowerCase()
  const f = norm(filter)
  const found = options.filter((o) => norm(labelOf(o)).includes(f))
  const optionId = (i: number) => `${listId}-option-${i}`

  // A click outside closes the list
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  // Keep the active option in view while moving with the arrows
  useEffect(() => {
    if (open) document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' })
  }, [open, active]) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (o: string) => {
    onToggle(o)
    setFilter('')
    setActive(Math.max(0, options.indexOf(o)))
  }

  return (
    <div className="ae-long">
      {picked.length > 0 && (
        <ul className="chip-list" aria-label={`Picked: ${name}`}>
          {picked.map((v) => (
            <li key={v}>
              <EditableTag type="editable" onRemove={() => onToggle(v)}>{labelOf(v)}</EditableTag>
            </li>
          ))}
        </ul>
      )}
      <div className="ae-combo" ref={wrapRef}>
        <Input
          className="ae-combo-input"
          role="combobox"
          aria-label={`Select a ${lower}`}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && found[active] ? optionId(active) : undefined}
          value={filter}
          placeholder={`Select a ${lower}`}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setFilter(e.target.value)
            setActive(0)
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              if (!open) setOpen(true)
              else setActive((i) => Math.min(i + 1, found.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((i) => Math.max(i - 1, 0))
            } else if (e.key === 'Enter' && open && found[active]) {
              e.preventDefault()
              pick(found[active])
            } else if (e.key === 'Escape' && open) {
              e.preventDefault()
              setOpen(false)
            }
          }}
        />
        <CaretDown size={16} aria-hidden="true" className="ae-combo-caret" />
        {open && (
          <ul id={listId} role="listbox" aria-multiselectable="true" aria-label={name} className="ae-combo-list">
            {found.length === 0 ? (
              <li role="presentation" className="ae-combo-empty">No {lower} matches “{filter.trim()}”.</li>
            ) : (
              found.map((o, i) => {
                const selected = picked.includes(o)
                return (
                  <li
                    key={o}
                    id={optionId(i)}
                    role="option"
                    aria-selected={selected}
                    className={`ae-combo-option${i === active ? ' is-active' : ''}`}
                    // Keep focus in the field
                    onPointerDown={(e) => e.preventDefault()}
                    onPointerMove={() => setActive(i)}
                    onClick={() => pick(o)}
                  >
                    <span>{labelOf(o)}</span>
                    {selected && <Check size={16} aria-hidden="true" className="ae-combo-check" />}
                  </li>
                )
              })
            )}
          </ul>
        )}
      </div>
    </div>
  )
}

/** A value to pick: the design system's interactable badge (a toggle button, accent when picked). */
function ValueChip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Badge type="interactable" className="ae-value" selected={pressed} onClick={onClick}>
      {children}
    </Badge>
  )
}

/** A segment's name in its row: one line, cut with an ellipsis, then the whole name in a tooltip. */
function RowName({ name }: { name: string }) {
  const [ref, cut] = useTruncated<HTMLSpanElement>(name)
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span ref={ref} className="ae-row-name">{name}</span>
        </TooltipTrigger>
        {cut && <TooltipContent side="top">{name}</TooltipContent>}
      </Tooltip>
    </TooltipProvider>
  )
}
