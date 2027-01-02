import { useMemo, useRef, type RefObject } from 'react'
import type { ReactTable } from '@tanstack/react-table'
import type { Respondent } from '@data/respondents'
import type { BulkCell } from '../components/EditableCell'
import type { ToastMessage } from '../components/Toast'
import { toClipboardTable } from '../import/spreadsheetPaste'
import type { BulkEditVersion } from '../prototype/bulkEditVersion'
import { clipboardCells, fieldText, inOptionOrder, valuesFromText, type BulkField } from './bulkFields'
import type { features } from './respondentsTable'
import type { CellRangeHandlers, CellSelection } from './useCellRange'

/** What to do with the values a respondent already has, in a column that takes several. */
export type BulkMode = 'add' | 'replace' | 'remove'

type Change = { id: string; field: BulkField; values: string[] }

const MAX_LABEL = 40
/** A column's name in a message: long ones are cut. */
const short = (label: string) => (label.length > MAX_LABEL ? `${label.slice(0, MAX_LABEL - 1).trimEnd()}…` : label)
const people = (n: number) => `${n} respondent${n === 1 ? '' : 's'}`

/** What the respondent's values become. */
function merged(field: BulkField, current: string[], mode: BulkMode, values: string[]) {
  if (field.kind !== 'many' || mode === 'replace') return values
  if (mode === 'add') return inOptionOrder(field, [...current, ...values])
  return current.filter((v) => !values.includes(v))
}

/**
 * Sets a column's value on several respondents at once, for the three ways to do it in the prototype
 * (see prototype/bulkEditVersion). Every change shows a message with Undo.
 */
export function useBulkEdit({ version, table, data, fields, pickedIds, hiddenPicked, edit, restore, undoRef, notify }: {
  version: BulkEditVersion
  table: ReactTable<typeof features, Respondent>
  data: readonly Respondent[]
  fields: readonly BulkField[]
  pickedIds: readonly string[]
  /** How many of the picked respondents the filters or the search leave out of the table. */
  hiddenPicked: number
  /** Changes respondents, keeping their rows in place. */
  edit: (ids: readonly string[], change: (r: Respondent) => Partial<Respondent>) => void
  /** Changes respondents as they are, to undo. */
  restore: (change: (r: Respondent) => Respondent) => void
  /** Undoes the last bulk change (Ctrl+Z in the table); the page empties it on any other edit. */
  undoRef: RefObject<(() => void) | null>
  notify: (text: string, action?: ToastMessage['action'], plain?: boolean) => void
}) {
  /** The cells selected in the table (version "cells"), kept by useCellRange. */
  const selection = useRef<CellSelection | null>(null)
  /** The last cells copied here: pasted as they were, without reading them back from text. */
  const copied = useRef<{ text: string; cells: string[][] } | null>(null)
  const byId = useMemo(() => new Map(data.map((r) => [r.id, r])), [data])
  const fieldOf = (columnId: string) => fields.find((f) => f.id === columnId)

  const write = (changes: Change[], text: string) => {
    const patches = new Map<string, Partial<Respondent>>()
    for (const { id, field, values } of changes) {
      const r = byId.get(id)
      if (!r) continue
      const patch = patches.get(id) ?? {}
      patches.set(id, { ...patch, ...field.patch({ ...r, ...patch }, values) })
    }
    const before = byId
    edit([...patches.keys()], (r) => patches.get(r.id) ?? {})
    const undo = () => {
      undoRef.current = null
      restore((r) => {
        const patch = patches.get(r.id)
        const was = before.get(r.id)
        if (!patch || !was) return r
        const keys = Object.keys(patch) as Array<keyof Respondent>
        // Another interview also cleared the invite
        if ('interviews' in patch) keys.push('invite')
        return { ...r, ...(Object.fromEntries(keys.map((k) => [k, was[k]])) as Partial<Respondent>) }
      })
      notify('Change undone')
    }
    undoRef.current = undo
    notify(text, { label: 'Undo', onClick: undo })
  }

  const updateField = (field: BulkField, ids: readonly string[], mode: BulkMode, values: string[]) =>
    write(
      ids.flatMap((id) => {
        const r = byId.get(id)
        return r ? [{ id, field, values: merged(field, field.get(r), mode, values) }] : []
      }),
      `${short(field.label)} updated for ${people(ids.length)}`,
    )

  // Menus with checkboxes save on each one, so what they call is always the last render's.
  const latest = useRef(updateField)
  latest.current = updateField

  /** The respondents an edit in this cell changes, or null when it changes only its own. */
  const bulkCell = (td: HTMLElement | null): BulkCell | null => {
    const { row, col } = td?.dataset ?? {}
    const field = col ? fieldOf(col) : undefined
    if (!row || !field) return null
    let ids: readonly string[]
    let note: string
    if (version === 'mixed') {
      if (pickedIds.length < 2 || !pickedIds.includes(row)) return null
      ids = pickedIds
      note = `Updates all ${ids.length} selected respondents${hiddenPicked ? `, ${hiddenPicked} not shown` : ''}`
    } else if (version === 'cells') {
      const cells = selection.current
      if (!cells || cells.rows.length < 2 || !cells.rows.includes(row) || !cells.cols.includes(field.id)) return null
      ids = cells.rows
      note = `Updates ${people(ids.length)}`
    } else return null
    return {
      note,
      commit: (next, was) => {
        if (field.kind !== 'many') return latest.current(field, ids, 'replace', next)
        // One checkbox at a time: it goes on or off for everyone, and their other values stay.
        const added = next.filter((v) => !was.includes(v))
        latest.current(field, ids, added.length ? 'add' : 'remove', added.length ? added : was.filter((v) => !next.includes(v)))
      },
    }
  }

  const writeCells = (rows: readonly string[], cols: readonly string[], valueAt: (field: BulkField, row: number, col: number) => string[] | null) => {
    const changes: Change[] = []
    let skipped = 0
    rows.forEach((id, r) =>
      cols.forEach((col, c) => {
        const field = fieldOf(col)
        const values = field ? valueAt(field, r, c) : null
        if (field && values) changes.push({ id, field, values })
        else skipped++
      }),
    )
    if (!changes.length) return notify('Nothing changed: these cells can’t take that value', undefined, true)
    const columns = new Set(changes.map((c) => c.field.id))
    const done = columns.size === 1 ? `${short(changes[0].field.label)} updated for ${people(changes.length)}` : `${changes.length} cells updated`
    write(changes, skipped ? `${done}, ${skipped} cell${skipped === 1 ? '' : 's'} skipped` : done)
  }

  const textAt = (id: string, col: string) => {
    const r = byId.get(id)
    const field = fieldOf(col)
    return r && field ? fieldText(field.get(r)) : String(table.getRow(id).getValue(col) ?? '')
  }

  const cellRange: CellRangeHandlers = {
    selection,
    canWrite: (cols) => cols.some((col) => !!fieldOf(col)),
    onCopy: ({ rows, cols }) => {
      const cells = rows.map((id) => cols.map((col) => textAt(id, col)))
      const text = toClipboardTable(cells)
      copied.current = { text, cells }
      return text
    },
    onPaste: ({ rows, cols }, text, rowsFrom, colsFrom) => {
      const own = copied.current?.text === text.replace(/\r\n?/g, '\n') ? copied.current.cells : null
      const cells = own ?? clipboardCells(text)
      const height = cells.length
      const width = Math.max(...cells.map((r) => r.length))
      // As in Excel: what was copied repeats over the selection when it fits a whole number of times; otherwise it goes in once.
      const repeats = rows.length % height === 0 && cols.length % width === 0
      const toRows = repeats ? rows : rowsFrom.slice(0, height)
      const toCols = repeats ? cols : colsFrom.slice(0, width)
      writeCells(toRows, toCols, (field, r, c) => valuesFromText(field, cells[r % height][c % width] ?? ''))
      return { rows: toRows, cols: toCols }
    },
    onFill: ({ rows, cols }, targets, up) =>
      writeCells(targets, cols, (field, i) => {
        // Upwards, the selection repeats from its last row
        const at = i % rows.length
        const source = byId.get(rows[up ? rows.length - 1 - at : at])
        return source ? field.get(source) : null
      }),
    onClear: ({ rows, cols }) => writeCells(rows, cols, (field) => (field.clearable ? [] : null)),
    onUndo: () => undoRef.current?.(),
  }

  return {
    updateField,
    bulkCell: version === 'mixed' || version === 'cells' ? bulkCell : undefined,
    cellRange: version === 'cells' ? cellRange : undefined,
  }
}
