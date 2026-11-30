import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { SEGMENTS, type SegmentKey, type SegmentValues } from '@data/respondents'
import { Checkbox } from '../components/Checkbox'
import { anchorFor, useAnchoredPosition } from '../components/FloatingMenu'
import { Icon } from '../components/Icon'
import { valueLabel } from './CriteriaChips'
import { CRITERIA_SEGMENTS, criteriaEntries } from './model'

/** When a menu last closed on Escape, so the modal around it doesn't close on the same key. */
let lastMenuEscape = 0
export const menuJustClosed = () => Date.now() - lastMenuEscape < 400

const fullLabel = (key: SegmentKey) => SEGMENTS.find((s) => s.key === key)!.label
const shortLabel = (key: SegmentKey) => {
  const s = SEGMENTS.find((x) => x.key === key)!
  return s.shortLabel ?? s.label
}

/**
 * Criteria as rows: "Segment · is any of · values". Only the segments in use show, each with its
 * picked values as removable chips; "Add criterion" picks another segment from the ones left.
 * People need every row; within a row any value counts.
 */
export function CriteriaBuilder({ value, onChange }: { value: SegmentValues; onChange: (next: SegmentValues) => void }) {
  // Rows keep their order and stay while their values are being picked (an empty row isn't a criterion yet).
  const [rows, setRows] = useState<SegmentKey[]>(() => criteriaEntries(value).map(([k]) => k))
  const [menu, setMenu] = useState<{ kind: 'add' } | { kind: 'segment'; row: SegmentKey } | { kind: 'values'; row: SegmentKey } | null>(null)
  const id = useId()
  const anchor = (what: string) => `${id}-${what}`
  const unused = CRITERIA_SEGMENTS.filter((s) => !rows.includes(s.key))

  // Rows the AI or a removed chip changed from outside (the values prop) are added at the end.
  useEffect(() => {
    const missing = criteriaEntries(value).map(([k]) => k).filter((k) => !rows.includes(k))
    if (missing.length > 0) setRows((r) => [...r, ...missing])
  }, [value])

  const setValues = (key: SegmentKey, values: string[]) => onChange({ ...value, [key]: values })
  const removeRow = (key: SegmentKey) => {
    setRows((r) => r.filter((k) => k !== key))
    onChange({ ...value, [key]: [] })
  }
  const addRow = (key: SegmentKey) => {
    setRows((r) => [...r, key])
    // Straight on to its values.
    requestAnimationFrame(() => setMenu({ kind: 'values', row: key }))
  }
  const changeSegment = (from: SegmentKey, to: SegmentKey) => {
    setRows((r) => r.map((k) => (k === from ? to : k)))
    onChange({ ...value, [from]: [], [to]: [] })
    requestAnimationFrame(() => setMenu({ kind: 'values', row: to }))
  }

  return (
    <div className="criteria-builder">
      {rows.length > 0 && (
        <ul className="criteria-rows">
          {rows.map((key) => {
            const picked = value[key] ?? []
            return (
              <li key={key} className="criteria-row-item">
                <button
                  type="button"
                  className="select dropdown-trigger criteria-segment"
                  data-menu-anchor={anchor(`seg-${key}`)}
                  aria-haspopup="menu"
                  aria-expanded={menu?.kind === 'segment' && menu.row === key}
                  title={fullLabel(key)}
                  onClick={() => setMenu({ kind: 'segment', row: key })}
                >
                  <span className="dropdown-value">{shortLabel(key)}</span>
                  <Icon name="caretDown" />
                </button>
                <span className="criteria-op">is any of</span>
                <div className="criteria-values">
                  {picked.map((v) => (
                    <span key={v} className="tag removable">
                      {valueLabel(key, v)}
                      <button
                        type="button"
                        className="chip-remove"
                        aria-label={`Remove ${valueLabel(key, v)}`}
                        onClick={() => setValues(key, picked.filter((x) => x !== v))}
                      >
                        <Icon name="x" small />
                      </button>
                    </span>
                  ))}
                  <button
                    type="button"
                    className={picked.length === 0 ? 'btn btn-outline btn-sm criteria-pick is-empty' : 'btn btn-ghost btn-sm criteria-pick'}
                    data-menu-anchor={anchor(`val-${key}`)}
                    aria-haspopup="menu"
                    aria-expanded={menu?.kind === 'values' && menu.row === key}
                    onClick={() => setMenu({ kind: 'values', row: key })}
                  >
                    {picked.length === 0 ? 'Choose values' : <><Icon name="plus" />Value</>}
                  </button>
                </div>
                <button type="button" className="icon-btn criteria-remove" aria-label={`Remove the ${shortLabel(key)} criterion`} title="Remove criterion" onClick={() => removeRow(key)}>
                  <Icon name="trash" />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <button
        type="button"
        className="btn btn-outline btn-sm add-btn"
        data-menu-anchor={anchor('add')}
        aria-haspopup="menu"
        aria-expanded={menu?.kind === 'add'}
        disabled={unused.length === 0}
        onClick={() => setMenu({ kind: 'add' })}
      >
        <Icon name="plus" />
        Add criterion
      </button>

      {menu?.kind === 'add' && (
        <SegmentMenu
          anchorKey={anchor('add')}
          options={unused.map((s) => s.key)}
          onPick={addRow}
          onClose={() => setMenu(null)}
        />
      )}
      {menu?.kind === 'segment' && (
        <SegmentMenu
          anchorKey={anchor(`seg-${menu.row}`)}
          current={menu.row}
          options={[menu.row, ...unused.map((s) => s.key)]}
          onPick={(to) => to !== menu.row && changeSegment(menu.row, to)}
          onClose={() => setMenu(null)}
        />
      )}
      {menu?.kind === 'values' && (
        <ValuesMenu
          anchorKey={anchor(`val-${menu.row}`)}
          segment={menu.row}
          picked={value[menu.row] ?? []}
          onChange={(values) => setValues(menu.row, values)}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  )
}

/**
 * A menu layer for the criteria. Rendered inside the open modal (a portal to the page body would
 * sit under the modal and be inert), fixed under its trigger. Escape and an outside press close it.
 */
function MenuLayer({ anchorKey, label, className, onClose, children }: {
  anchorKey: string
  label: string
  className?: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useAnchoredPosition(ref, anchorKey, 'start')

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Element
      if (!ref.current?.contains(t) && !t.closest(`[data-menu-anchor="${anchorKey}"]`)) onClose()
    }
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      lastMenuEscape = Date.now()
      onClose()
      anchorFor(anchorKey)?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [anchorKey, onClose])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Tab') {
      onClose()
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = Array.from(ref.current!.querySelectorAll<HTMLElement>('.menu-item'))
    const i = items.indexOf(document.activeElement as HTMLElement)
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }

  const host = document.getElementById('audience-editor') ?? document.body
  return createPortal(
    <div ref={ref} className={['menu cell-menu criteria-menu', className].filter(Boolean).join(' ')} role="menu" aria-label={label} onKeyDown={onKeyDown}>
      {children}
    </div>,
    host,
  )
}

function SegmentMenu({ anchorKey, current, options, onPick, onClose }: {
  anchorKey: string
  current?: SegmentKey
  options: SegmentKey[]
  onPick: (key: SegmentKey) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const host = ref.current?.parentElement
    ;(host?.querySelector<HTMLElement>('[aria-checked="true"]') ?? host?.querySelector<HTMLElement>('.menu-item'))?.focus({ preventScroll: true })
  }, [])
  return (
    <MenuLayer anchorKey={anchorKey} label="Segments" className="criteria-segment-menu" onClose={onClose}>
      <span ref={ref} hidden />
      {options.map((key) => (
        <button
          key={key}
          type="button"
          role="menuitemradio"
          aria-checked={key === current}
          className="menu-item"
          title={fullLabel(key)}
          onClick={() => {
            onClose()
            onPick(key)
          }}
        >
          <span className="menu-item-label">{shortLabel(key)}</span>
          <span className="menu-check">{key === current && <Icon name="check" />}</span>
        </button>
      ))}
    </MenuLayer>
  )
}

/** The segment's values as checkboxes; a search box when there are many. Picks apply as they're ticked. */
function ValuesMenu({ anchorKey, segment, picked, onChange, onClose }: {
  anchorKey: string
  segment: SegmentKey
  picked: string[]
  onChange: (values: string[]) => void
  onClose: () => void
}) {
  const options = SEGMENTS.find((s) => s.key === segment)!.options
  const searchable = options.length > 8
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = q ? options.filter((o) => valueLabel(segment, o).toLowerCase().includes(q)) : options
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    ref.current?.parentElement?.querySelector<HTMLElement>(searchable ? 'input[type="search"]' : '.menu-item')?.focus({ preventScroll: true })
  }, [])
  const toggle = (o: string) => onChange(picked.includes(o) ? picked.filter((x) => x !== o) : options.filter((x) => x === o || picked.includes(x)))

  return (
    <MenuLayer anchorKey={anchorKey} label={`${shortLabel(segment)} values`} className={searchable ? 'cell-menu-search' : undefined} onClose={onClose}>
      <span ref={ref} hidden />
      {searchable && (
        <label className="field field-sm">
          <Icon name="search" />
          <input type="search" aria-label={`Search ${shortLabel(segment)}`} placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      )}
      <div className={searchable ? 'cell-menu-list' : undefined}>
        {shown.length === 0 ? (
          <p className="menu-empty">No value matches “{query}”.</p>
        ) : (
          shown.map((o) => (
            <label key={o} className="menu-item" role="menuitemcheckbox" aria-checked={picked.includes(o)} tabIndex={-1}>
              <Checkbox checked={picked.includes(o)} onChange={() => toggle(o)} />
              <span className="menu-item-label">{valueLabel(segment, o)}</span>
            </label>
          ))
        )}
      </div>
    </MenuLayer>
  )
}
