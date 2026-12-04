import { useEffect, useId, useState, type ReactNode } from 'react'
import { Button } from '@discuss-ds/ui'
import type { SegmentKey } from '@data/respondents'
import { Icon } from '../../components/Icon'
import { SegmentMenu, ValuesMenu } from './menus'
import { CRITERIA_SEGMENTS, criteriaEntries, segmentName, toggleValue, valuesText, type SegmentsProps } from './shared'

/** A row of the picker; `key` is null until its segment is chosen. */
type Row = { id: number; key: SegmentKey | null }

let nextId = 1
const row = (key: SegmentKey | null): Row => ({ id: nextId++, key })

/**
 * The profile's segments: a row per segment, a dropdown to pick the segment and one to tick its
 * values. The simplest form layout, read left to right: "Gender · Female, Male".
 * `actions` sit on the same line as "Add segment" (the editor puts "Suggest from description" there).
 * Nothing opens on its own: "Add segment" only adds a row, and each dropdown opens on a click.
 */
export function SegmentsPicker({ value, onChange, actions }: SegmentsProps & { actions?: ReactNode }) {
  // A profile with no criteria starts with one empty row, ready to fill.
  const [rows, setRows] = useState<Row[]>(() => {
    const keys = criteriaEntries(value).map(([k]) => k)
    return keys.length > 0 ? keys.map(row) : [row(null)]
  })
  // Which menu is open: a row's segments (by row id, as a new row has no segment yet) or a segment's values.
  const [menu, setMenu] = useState<{ kind: 'segment'; row: number } | { kind: 'values'; key: SegmentKey } | null>(null)
  const id = useId()
  const anchor = (key: SegmentKey) => `${id}-${key}`
  const segmentAnchor = (rowId: number) => `${id}-seg-${rowId}`
  const used = rows.flatMap((r) => (r.key ? [r.key] : []))

  // Segments the AI suggested (or that came in from outside) get a row too, in place of the empty ones.
  useEffect(() => {
    const missing = criteriaEntries(value).map(([k]) => k).filter((k) => !used.includes(k))
    if (missing.length > 0) setRows((r) => [...r.filter((x) => x.key !== null), ...missing.map(row)])
  }, [value])

  const setSegment = (rowId: number, key: SegmentKey) => {
    const old = rows.find((r) => r.id === rowId)?.key
    setRows((r) => r.map((x) => (x.id === rowId ? { ...x, key } : x)))
    onChange({ ...value, ...(old ? { [old]: [] } : {}), [key]: [] })
  }
  const removeRow = (rowId: number) => {
    const old = rows.find((r) => r.id === rowId)?.key
    setRows((r) => r.filter((x) => x.id !== rowId))
    if (old) onChange({ ...value, [old]: [] })
  }

  return (
    <div className="seg-picker">
      {rows.length > 0 && (
        <ul className="seg-rows">
          {rows.map(({ id: rowId, key }) => {
            const picked = key ? (value[key] ?? []) : []
            return (
              <li key={rowId} className="seg-row">
                <button
                  type="button"
                  className="select seg-select seg-values-trigger"
                  data-menu-anchor={segmentAnchor(rowId)}
                  aria-haspopup="menu"
                  aria-expanded={menu?.kind === 'segment' && menu.row === rowId}
                  aria-label={key ? `Segment: ${segmentName(key)}` : 'Segment'}
                  onClick={() => setMenu(menu?.kind === 'segment' && menu.row === rowId ? null : { kind: 'segment', row: rowId })}
                >
                  <span className={key ? 'seg-values-text' : 'seg-values-text is-placeholder'}>{key ? segmentName(key) : 'Choose a segment'}</span>
                </button>
                <button
                  type="button"
                  className="select seg-select seg-values-trigger"
                  disabled={!key}
                  data-menu-anchor={key ? anchor(key) : undefined}
                  aria-haspopup="menu"
                  aria-expanded={menu?.kind === 'values' && menu.key === key}
                  aria-label={key ? `${segmentName(key)} values` : 'Values'}
                  onClick={() => key && setMenu(menu?.kind === 'values' && menu.key === key ? null : { kind: 'values', key })}
                >
                  <span className={picked.length ? 'seg-values-text' : 'seg-values-text is-placeholder'}>
                    {picked.length && key ? valuesText(key, picked) : 'Choose values'}
                  </span>
                </button>
                <Button variant="ghost" size="icon-sm" className="seg-remove" aria-label="Remove segment" title="Remove segment" onClick={() => removeRow(rowId)}>
                  <Icon name="x" />
                </Button>
              </li>
            )
          })}
        </ul>
      )}
      <div className="seg-actions">
        <Button variant="ghost" size="sm" onClick={() => setRows((r) => [...r, row(null)])}>
          <Icon name="plus" small />
          Add segment
        </Button>
        {actions}
      </div>
      {menu?.kind === 'segment' && (() => {
        const current = rows.find((r) => r.id === menu.row)?.key ?? null
        return (
          <SegmentMenu
            anchorKey={segmentAnchor(menu.row)}
            current={current}
            // A segment is used once per profile: other rows' segments aren't offered.
            options={CRITERIA_SEGMENTS.map((s) => s.key).filter((k) => k === current || !used.includes(k))}
            onPick={(key) => setSegment(menu.row, key)}
            onClose={() => setMenu(null)}
          />
        )
      })()}
      {menu?.kind === 'values' && (
        <ValuesMenu
          anchorKey={anchor(menu.key)}
          segment={menu.key}
          picked={value[menu.key] ?? []}
          onToggle={(v) => onChange(toggleValue(value, menu.key, v))}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  )
}
