import { useEffect, useId, useRef, useState } from 'react'
import { CaretDown, CaretRight, Check } from '@phosphor-icons/react'
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EditableTag,
  Input,
  SearchBar,
  Slider,
  TabItem,
  TabNavigation,
  Tabs,
  TabsContent,
  Textarea,
  ToastInline,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@discuss-ds/ui'
import type { SegmentKey, SegmentValues } from '@data/respondents'
import { Icon } from '../components/Icon'
import { useTruncated } from '../hooks/useTruncated'
import { navigate } from '../study/router'
import { WRITE_MS, accept, suggestCriteria, type Suggestion } from './ai'
import { validate, type Errors } from './AudienceEditor'
import { SuggestionList } from './SuggestionList'
import {
  CRITERIA_SEGMENTS,
  DESCRIPTION_MAX,
  MAX_AUDIENCES,
  NAME_MAX,
  SESSIONS_DEFAULT,
  SESSIONS_MAX,
  SESSIONS_MIN,
  audienceLabel,
  blankDraft,
  criteriaCount,
  criteriaEntries,
  valueLabel,
  OTHER_SEGMENTS,
  otherEntries,
  toggleOther,
  type AudienceDraft,
  type NewSegment,
  type OtherValues,
  type ProjectAudience,
} from './model'
import { optionsOf, segmentName, toggleValue } from './segments/shared'
import { addAudiences, deleteAudience, updateAudience, useProjectAudiences } from './store'

/*
 * The second version of the audience profile editor, on a page of its own (to compare with the
 * modal). Inspired by Lyssna's demographics picker: every segment is listed, grouped, as a row
 * that opens to show its values as chips; a search field narrows the list. The summary on the
 * right lists what is picked.
 */

/** Demographics first in the order a recruiter thinks of them; any other demographic segment after them. */
const DEMOGRAPHIC_ORDER: SegmentKey[] = ['gender', 'age', 'country', 'zone', 'environment', 'income', 'education', 'employment', 'household', 'ethnicity']
const keysOf = (type: 'Demographic' | 'Behavioral') => CRITERIA_SEGMENTS.filter((s) => s.type === type).map((s) => s.key)
const byOrder = (keys: SegmentKey[]) => [
  ...DEMOGRAPHIC_ORDER.filter((k) => keys.includes(k)),
  ...keys.filter((k) => !DEMOGRAPHIC_ORDER.includes(k)),
]
/** The org's segments by type. "Others" (the segments created for this project) is added by the browser. */
const SEGMENT_GROUPS = [
  { title: 'Demographics', keys: byOrder(keysOf('Demographic')) },
  { title: 'Behavioral', keys: keysOf('Behavioral') },
].filter((g) => g.keys.length > 0)

/** Segments with more options than this (countries) get a dropdown field instead of chips. */
const LONG_LIST = 12

const norm = (s: string) => s.toLocaleLowerCase().trim()

export function AudienceEditorPage({ audienceId }: { audienceId: string }) {
  const audiences = useProjectAudiences()
  const isNew = audienceId === 'new'
  const audience = isNew ? undefined : audiences.find((a) => a.id === audienceId)
  const back = () => navigate({ name: 'audiences' })

  if (isNew && audiences.length >= MAX_AUDIENCES) {
    return (
      <PageMessage title="New audience profile" onBack={back}>
        A project can have up to {MAX_AUDIENCES} audience profiles. Delete one to add another.
      </PageMessage>
    )
  }
  if (!isNew && !audience) {
    return (
      <PageMessage title="Audience profile not found" onBack={back}>
        It may have been deleted.
      </PageMessage>
    )
  }
  return <Editor audience={audience} onDone={back} />
}

function PageMessage({ title, children, onBack }: { title: string; children: React.ReactNode; onBack: () => void }) {
  return (
    <div className="page-frame is-narrow">
      <header className="page-head">
        <h1 id="page-title" tabIndex={-1}>{title}</h1>
      </header>
      <section className="card ae-card ae-message">
        <p>{children}</p>
        <Button variant="outline" onClick={onBack}>Back to Audience Profiles</Button>
      </section>
    </div>
  )
}

function Editor({ audience, onDone }: {
  audience?: ProjectAudience
  onDone: () => void
}) {
  const [draft, setDraft] = useState<AudienceDraft>(() => audience ?? blankDraft())
  const [errors, setErrors] = useState<Errors>({})
  const [tab, setTab] = useState<'search' | 'ai'>('search')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const patch = (p: Partial<AudienceDraft>) => {
    setDraft((d) => ({ ...d, ...p }))
    setErrors((e) => {
      const next = { ...e }
      for (const k of Object.keys(p)) delete next[k === 'newSegments' || k === 'otherCriteria' ? 'criteria' : (k as keyof Errors)]
      return next
    })
  }
  const setCriteria = (criteria: SegmentValues) => patch({ criteria })

  // After a failed save, focus the first field with an error (once the errors are on screen).
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (attempt === 0) return
    document.querySelector<HTMLElement>('.ae-page [aria-invalid="true"], .ae-page .criteria-error')?.focus()
  }, [attempt])

  const save = () => {
    const found = validate(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      setAttempt((n) => n + 1)
      return
    }
    const criteria = Object.fromEntries(criteriaEntries(draft.criteria))
    const otherCriteria = Object.fromEntries(otherEntries(draft.otherCriteria).map(([def, values]) => [def.key, values]))
    const clean = { ...draft, criteria, otherCriteria, name: draft.name.trim(), description: draft.description.trim() }
    if (audience) updateAudience(audience.id, clean)
    else addAudiences([clean])
    onDone()
  }

  return (
    <div className="page-frame is-narrow ae-page">
      <header className="page-head">
        <h1 id="page-title" tabIndex={-1}>{audience ? 'Edit audience profile' : 'New audience profile'}</h1>
      </header>

      <div className="ae-layout">
        <div className="ae-main">
          <section className="card ae-card" aria-labelledby="ae-details-h">
            <h2 id="ae-details-h" className="ae-card-title">Details</h2>
            <Input
              id="audience-editor-name"
              label="Name"
              value={draft.name}
              maxLength={NAME_MAX}
              placeholder="For example: Women in Uruguay, medium income"
              status={errors.name ? 'error' : 'default'}
              message={errors.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
            <Textarea
              id="audience-editor-desc"
              label="Description"
              rows={3}
              value={draft.description}
              maxLength={DESCRIPTION_MAX}
              placeholder="Who they are and why this project wants to hear from them."
              status={errors.description ? 'error' : 'default'}
              message={errors.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
          </section>

          <SessionsCard value={draft.sessions ?? SESSIONS_DEFAULT} onChange={(sessions) => patch({ sessions })} />

          <section className="card ae-card" aria-labelledby="ae-criteria-h">
            <div className="ae-card-head">
              <h2 id="ae-criteria-h" className="ae-card-title">Criteria</h2>
              <p className="ae-card-help">Select the segments that define this profile.</p>
            </div>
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
                  criteria={draft.criteria}
                  onChange={setCriteria}
                  otherCriteria={draft.otherCriteria}
                  onOtherChange={(otherCriteria) => patch({ otherCriteria })}
                  newSegments={draft.newSegments}
                  onRemoveNew={(id) => patch({ newSegments: draft.newSegments.filter((x) => x.id !== id) })}
                />
              </TabsContent>
              <TabsContent value="ai" className="ae-tab-panel">
                <FindWithAi draft={draft} onTake={(next) => patch({ criteria: next.criteria, newSegments: next.newSegments })} />
              </TabsContent>
            </Tabs>
          </section>
        </div>

        <Summary
          draft={draft}
          error={errors.criteria}
          onChange={patch}
          actions={
            <>
              {audience && (
                <Button variant="ghost" className="audience-delete" onClick={() => setConfirmDelete(true)}>
                  <Icon name="trash" />
                  Delete
                </Button>
              )}
              <span className="ae-actions-end">
                <Button variant="outline" onClick={onDone}>Cancel</Button>
                <Button onClick={save}>{audience ? 'Save' : 'Create audience profile'}</Button>
              </span>
            </>
          }
        />
      </div>

      {confirmDelete && audience && (
        <Dialog open onOpenChange={(open) => !open && setConfirmDelete(false)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete “{audienceLabel(audience)}”?</DialogTitle>
            </DialogHeader>
            <DialogBody>
              <DialogDescription>
                People stay in the grid; they just won&apos;t be sorted into this audience profile any more.
              </DialogDescription>
            </DialogBody>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
              <Button
                variant="destructive"
                onClick={() => {
                  deleteAudience(audience.id)
                  onDone()
                }}
              >
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

/* ---------- Number of sessions: a slider with marks, and the number beside it ---------- */

/** The marks over the slider: its ends and every 5. */
const SESSION_MARKS = [SESSIONS_MIN, 5, 10, 15, 20, SESSIONS_MAX]

/**
 * How many sessions to run with the profile: the design system's Slider and a plain number field,
 * kept in step. The field takes any whole number from 1 (the slider stays at its end above 25).
 * The DS slider has no marks, so they sit over it here, centred where the thumb would be
 * (the thumb, 16px, stays inside the track: its centre runs from 8px to 8px before the end).
 */
function SessionsCard({ value, onChange }: { value: number; onChange: (sessions: number) => void }) {
  const at = (v: number) => (v - SESSIONS_MIN) / (SESSIONS_MAX - SESSIONS_MIN)
  // What the field shows: it may be empty while someone types; the slider moving rewrites it
  const [text, setText] = useState(String(value))
  useEffect(() => {
    setText((t) => (Number(t) === value ? t : String(value)))
  }, [value])
  return (
    <section className="card ae-card" aria-labelledby="ae-sessions-h">
      <div className="ae-card-head">
        <h2 id="ae-sessions-h" className="ae-card-title">Number of sessions</h2>
        <p id="ae-sessions-help" className="ae-card-help">How many sessions to run with people who match this profile.</p>
      </div>
      <div className="ae-sessions">
        <div className="ae-sessions-track">
          <div className="ae-marks" aria-hidden="true">
            {SESSION_MARKS.map((m) => (
              <span key={m} className="ae-mark" style={{ left: `calc(8px + ${at(m)} * (100% - 16px))` }}>{m}</span>
            ))}
          </div>
          <Slider
            min={SESSIONS_MIN}
            max={SESSIONS_MAX}
            step={1}
            value={[Math.min(value, SESSIONS_MAX)]}
            onValueChange={([v]) => v !== undefined && onChange(v)}
            aria-labelledby="ae-sessions-h"
            aria-describedby="ae-sessions-help"
          />
        </div>
        <Input
          className="ae-number"
          aria-labelledby="ae-sessions-h"
          aria-describedby="ae-sessions-help"
          inputMode="numeric"
          maxLength={3}
          value={text}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '')
            setText(digits)
            const n = Number(digits)
            if (n >= SESSIONS_MIN) onChange(n)
          }}
          // Left empty (or 0): back to the last number
          onBlur={() => setText(String(value))}
        />
      </div>
    </section>
  )
}

/* ---------- Search: every segment, grouped, as rows that open ---------- */

function SegmentBrowser({ criteria, onChange, otherCriteria, onOtherChange, newSegments, onRemoveNew }: {
  criteria: SegmentValues
  onChange: (next: SegmentValues) => void
  /** Picks in the org's segments of another type (OTHER_SEGMENTS): listed under Others. */
  otherCriteria: OtherValues | undefined
  onOtherChange: (next: OtherValues) => void
  /** Segments created for this project (from Find with AI): listed under Others, after the org's. */
  newSegments: readonly NewSegment[]
  onRemoveNew: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  // Rows the user opened or closed (by segment key, or a new segment's id); the others are open when they have a pick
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
  const others = newSegments.filter((s) => !q || norm(s.name).includes(q) || norm(s.value).includes(q))
  const showOthers = otherRows.length > 0 || others.length > 0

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
      {groups.length === 0 && !showOthers ? (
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
      {showOthers && (
        <section className="ae-group" aria-label="Others">
          <h3 className="ae-group-title">Others</h3>
          <ul className="ae-rows">
            {otherRows.map(({ def, options, byValue }) => {
              const picked = otherCriteria?.[def.key] ?? []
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
              {others.map((s) => {
                const open = opened[s.id] ?? true
                return (
                  <NewSegmentRow
                    key={s.id}
                    segment={s}
                    open={open}
                    onToggle={() => setOpened((o) => ({ ...o, [s.id]: !open }))}
                    onRemove={() => onRemoveNew(s.id)}
                  />
                )
              })}
          </ul>
        </section>
      )}
    </div>
  )
}

/** A segment created for this project: its one value, removable (removing it drops the segment). */
function NewSegmentRow({ segment, open, onToggle, onRemove }: {
  segment: NewSegment
  open: boolean
  onToggle: () => void
  onRemove: () => void
}) {
  const panelId = useId()
  return (
    <li className={`ae-row${open ? ' is-open' : ''}`}>
      <h4 className="ae-row-head">
        <button type="button" className="ae-row-trigger" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
          <RowName name={segment.name} />
          <Badge type="secondary">1 selected</Badge>
          {open ? <CaretDown size={16} aria-hidden="true" className="ae-row-caret" /> : <CaretRight size={16} aria-hidden="true" className="ae-row-caret" />}
        </button>
      </h4>
      {open && (
        <div id={panelId} className="ae-row-panel ae-new-panel">
          <EditableTag type="editable" onRemove={onRemove}>{segment.value}</EditableTag>
          <p className="ae-card-help">Created for this project only, not your organization.</p>
        </div>
      )}
    </li>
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
  const toggle = onToggleValue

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
            <LongValues labelOf={labelOf} name={name} options={options} picked={picked} onToggle={toggle} />
          ) : (
            <div className="ae-chips" role="group" aria-label={name}>
              {/* "Any" is the segment with nothing picked: everyone counts */}
              <ValueChip pressed={picked.length === 0} onClick={onClear}>Any</ValueChip>
              {options.map((o) => (
                <ValueChip key={o} pressed={picked.includes(o)} onClick={() => toggle(o)}>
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

/**
 * A value to pick: the design system's interactable badge (a toggle button, accent when picked),
 * without its drag handle on hover: these values aren't reordered.
 */
function ValueChip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Badge type="interactable" className="ae-value" selected={pressed} onClick={onClick}>
      {children}
    </Badge>
  )
}

/**
 * A segment's name in its row: one line, cut with an ellipsis when it doesn't fit, and then the whole
 * name in a tooltip on hover. Screen readers always get the whole name: it is all in the text.
 */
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

/* ---------- Find with AI: criteria from the description ---------- */

/** Off for now: the button reads "Not implemented yet" and can't be clicked. Set to true to bring it back. */
const AI_READY = false as boolean

function FindWithAi({ draft, onTake }: { draft: AudienceDraft; onTake: (next: AudienceDraft) => void }) {
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null)
  const [suggesting, setSuggesting] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const hasDescription = draft.description.trim() !== ''

  const suggest = () => {
    setSuggesting(true)
    timer.current = window.setTimeout(() => {
      setSuggestions(suggestCriteria(draft))
      setSuggesting(false)
    }, WRITE_MS)
  }
  const take = (list: Suggestion[]) => {
    let next = draft
    for (const s of list) next = accept(next, s)
    onTake(next)
    const ids = new Set(list.map((s) => s.id))
    drop((s) => ids.has(s.id))
  }
  const drop = (gone: (s: Suggestion) => boolean) =>
    setSuggestions((prev) => {
      const left = prev?.filter((s) => !gone(s)) ?? []
      return left.length > 0 ? left : null
    })

  return (
    <div className="ae-ai">
      <p className="ae-card-help">
        {hasDescription ? 'Reads your description and suggests segments; nothing is added until you say so.' : 'Write a description in Details first.'}
      </p>
      <div>
        <Button variant="outline" disabled={!AI_READY || !hasDescription || suggesting} onClick={suggest}>
          <Icon name="sparkle" small />
          {!AI_READY ? 'Not implemented yet' : suggesting ? 'Reading the description…' : 'Suggest from description'}
        </Button>
      </div>
      {suggestions !== null &&
        (suggestions.length > 0 ? (
          <SuggestionList
            title="Suggested from your description"
            suggestions={suggestions}
            onAccept={(s) => take([s])}
            onDismiss={(s) => drop((x) => x.id === s.id)}
            onAcceptAll={() => take(suggestions)}
          />
        ) : (
          <ToastInline variant="info" closeLabel="Hide" onClose={() => setSuggestions(null)}>
            Nothing new to suggest. Say who they are in the description (gender, country, age, income) and try again.
          </ToastInline>
        ))}
    </div>
  )
}

/* ---------- Summary: what is picked ---------- */

/**
 * A card beside the form that stays in view as the page scrolls: the criteria picked so far, by
 * segment, each removable, with "Clear all", then the actions.
 */
function Summary({ draft, error, onChange, actions }: {
  draft: AudienceDraft
  error?: string
  onChange: (p: Partial<AudienceDraft>) => void
  actions: React.ReactNode
}) {
  const entries = criteriaEntries(draft.criteria)
  const count = criteriaCount(draft)

  return (
    <aside className="card ae-card ae-summary" aria-labelledby="ae-summary-h">
      <h2 id="ae-summary-h" className="ae-card-title">Summary</h2>

      <div className="ae-summary-sessions">
        <h3 className="ae-group-title">Sessions</h3>
        <p className="ae-summary-sessions-value">{draft.sessions ?? SESSIONS_DEFAULT}</p>
      </div>

      <div className="ae-picked">
        <div className="ae-picked-head">
          <h3 className="ae-group-title">Criteria{count > 0 ? ` (${count})` : ''}</h3>
          {count > 0 && (
            <Button variant="ghost" size="sm" onClick={() => onChange({ criteria: {}, newSegments: [], otherCriteria: {} })}>Clear all</Button>
          )}
        </div>
        {count === 0 ? (
          <p className="ae-card-help">None yet.</p>
        ) : (
          <dl className="ae-picked-list">
            {entries.map(([key, values]) => (
              <div key={key} className="ae-picked-row">
                <dt>{segmentName(key)}</dt>
                <dd>
                  {values.map((v) => (
                    <EditableTag
                      key={v}
                      type="editable"
                      onRemove={() => onChange({ criteria: toggleValue(draft.criteria, key, v) })}
                    >
                      {valueLabel(key, v)}
                    </EditableTag>
                  ))}
                </dd>
              </div>
            ))}
            {otherEntries(draft.otherCriteria).map(([def, values]) => (
              <div key={def.key} className="ae-picked-row">
                <dt>{def.label}</dt>
                <dd>
                  {values.map((v) => (
                    <EditableTag key={v} type="editable" onRemove={() => onChange({ otherCriteria: toggleOther(draft.otherCriteria, def.key, v) })}>
                      {v}
                    </EditableTag>
                  ))}
                </dd>
              </div>
            ))}
            {draft.newSegments.map((s) => (
              <div key={s.id} className="ae-picked-row">
                <dt>{s.name} (new)</dt>
                <dd>
                  <EditableTag type="editable" onRemove={() => onChange({ newSegments: draft.newSegments.filter((x) => x.id !== s.id) })}>
                    {s.value}
                  </EditableTag>
                </dd>
              </div>
            ))}
          </dl>
        )}
        {error && (
          <p className="field-error criteria-error" tabIndex={-1}>
            <Icon name="warningCircleFill" small />
            {error}
          </p>
        )}
      </div>

      <div className="ae-actions">{actions}</div>
    </aside>
  )
}
