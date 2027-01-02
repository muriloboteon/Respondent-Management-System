import { useEffect, useState, type CSSProperties, type Ref } from 'react'
import sliders from '../assets/sidebar/sliders.svg'
import { Button, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@discuss-ds/ui'
import { Icon } from '../components/Icon'
import { BULK_EDIT_VERSIONS, setBulkEditVersion, useBulkEditVersion } from './bulkEditVersion'
import { FILTER_VERSIONS, setFilterVersion, useFilterVersion } from './filterVersion'
import { SCENARIO_CATEGORIES, categoryOf, scenarioLabel, setScenario, useScenario } from './scenarios'
import { VIEWS_VERSIONS, setViewsVersion, useViewsVersion } from './viewsVersion'
import { RELEASES, inRelease, setRelease, useRelease, type Release } from './release'

/** Width of the states drawer; the page makes room for it. */
export const PROTOTYPE_DRAWER_W = 340

const SlidersIcon = () => <span className="ps-icon" style={{ '--icon': `url("${sliders}")` } as CSSProperties} aria-hidden="true" />

/**
 * Bottom of the project sidebar (Respondents only, for now): the state on view, with Reset, and
 * the button that opens the states drawer.
 */
export function PrototypeStatesButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const scenario = useScenario()
  return (
    <div className="proto-states">
      {scenario.id !== 'default' && (
        <div className="proto-badge" role="status">
          <span className="proto-badge-text">
            Viewing: <strong>{scenarioLabel(scenario.id)}</strong>
          </span>
          <button type="button" className="btn-link" onClick={() => setScenario('default')}>
            Reset
          </button>
        </div>
      )}
      <button type="button" className="ps-item proto-toggle" aria-expanded={open} aria-controls={open ? 'prototype-states' : undefined} onClick={onToggle}>
        <SlidersIcon />
        <span className="ps-label">Prototype states</span>
      </button>
    </div>
  )
}

/**
 * A prototype-only drawer docked at the right edge of the window, beside the page's own side
 * panel, so nothing covers the table. A dropdown picks the category; its states are listed below.
 * One click on a state applies it, and clicking the current one again replays it.
 */
export function PrototypeStatesDrawer({ closeRef, onClose }: { closeRef?: Ref<HTMLButtonElement>; onClose: () => void }) {
  const scenario = useScenario()
  const activeCategory = categoryOf(scenario.id).id
  const [categoryId, setCategoryId] = useState(activeCategory)
  // A state picked elsewhere (a link) shows its category; Reset stays in the one on view.
  useEffect(() => {
    if (scenario.id !== 'default') setCategoryId(activeCategory)
  }, [scenario.id, activeCategory])
  const active = scenario.id !== 'default'
  const release = useRelease()
  const filterVersion = useFilterVersion()
  const viewsVersion = useViewsVersion()
  const bulkEditVersion = useBulkEditVersion()
  // States of a feature the release doesn't have are left out, and so is a category left with none.
  const categories = SCENARIO_CATEGORIES
    .map((c) => ({ ...c, states: c.states.filter((s) => !s.feature || inRelease(s.feature, release)) }))
    .filter((c) => (c.feature ? inRelease(c.feature, release) : c.states.length > 0))
  const category = categories.find((c) => c.id === categoryId) ?? categories[0]
  const pickRelease = (next: Release) => {
    const state = categoryOf(scenario.id).states.find((s) => s.id === scenario.id)
    if (state?.feature && !inRelease(state.feature, next)) setScenario('default')
    setRelease(next)
  }

  return (
    <aside id="prototype-states" className="proto-drawer" aria-labelledby="prototype-states-h">
      <div className="detail-bar">
        <span className="detail-kind" id="prototype-states-h">
          <SlidersIcon />
          Prototype states
        </span>
        <span className="detail-bar-actions">
          {active && (
            <button type="button" className="btn-link proto-reset" onClick={() => setScenario('default')}>
              Reset
            </button>
          )}
          <Button ref={closeRef} type="button" variant="ghost" size="icon-sm" aria-label="Close prototype states" title="Close" onClick={onClose}>
            <Icon name="x" />
          </Button>
        </span>
      </div>
      <div className="detail-scroll proto-drawer-body">
        <p className="proto-intro">See this page as each release, and in its edge-case states. Your data isn’t changed.</p>
        <div className="proto-field">
          <Label htmlFor="proto-release">Release</Label>
          <Select value={String(release)} onValueChange={(v) => pickRelease(Number(v) as Release)}>
            <SelectTrigger id="proto-release">
              <SelectValue />
            </SelectTrigger>
            <SelectContent style={{ zIndex: 60, width: 'var(--radix-select-trigger-width)' }}>
              {RELEASES.map((r) => (
                <SelectItem key={r.id} value={String(r.id)}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="proto-field">
          <Label htmlFor="proto-category">Category</Label>
          <Select value={category.id} onValueChange={setCategoryId}>
            <SelectTrigger id="proto-category">
              <SelectValue />
            </SelectTrigger>
            {/* Above the drawer (40): the DS list's own layer is lower */}
            <SelectContent style={{ zIndex: 60, width: 'var(--radix-select-trigger-width)' }}>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {category.id === 'filters' && <VersionField versions={FILTER_VERSIONS} value={filterVersion} onChange={setFilterVersion} />}
        {category.id === 'views' && <VersionField versions={VIEWS_VERSIONS} value={viewsVersion} onChange={setViewsVersion} />}
        {category.id === 'bulk-edit' ? (
          <StateList title="Options" items={BULK_EDIT_VERSIONS} current={bulkEditVersion} onPick={setBulkEditVersion} />
        ) : (
          <StateList title="States" items={category.states} current={scenario.id} onPick={setScenario} />
        )}
      </div>
    </aside>
  )
}

/** A category's states (or its options), one of them on view. */
function StateList<T extends string>({ title, items, current, onPick }: {
  title: string
  items: Array<{ id: T; label: string; description?: string }>
  current: T
  onPick: (id: T) => void
}) {
  return (
    <>
      <p className="proto-list-head" id="proto-states-h">{title}</p>
      <ul className="proto-state-list" aria-labelledby="proto-states-h">
        {items.map((s) => (
          <li key={s.id}>
            <button type="button" className="proto-state" aria-pressed={s.id === current} onClick={() => onPick(s.id)}>
              <span className="proto-state-text">
                <span className="proto-state-label">{s.label}</span>
                {s.description && <span className="proto-state-desc">{s.description}</span>}
              </span>
              {s.id === current && <Icon name="check" />}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Picks between the takes on a feature, in the category that has them. */
function VersionField<T extends string>({ versions, value, onChange }: { versions: Array<{ id: T; label: string }>; value: T; onChange: (version: T) => void }) {
  return (
    <div className="proto-field">
      <Label htmlFor="proto-version">Version</Label>
      <Select value={value} onValueChange={(v) => onChange(v as T)}>
        <SelectTrigger id="proto-version">
          <SelectValue />
        </SelectTrigger>
        <SelectContent style={{ zIndex: 60, width: 'var(--radix-select-trigger-width)' }}>
          {versions.map((v) => (
            <SelectItem key={v.id} value={v.id}>
              {v.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
