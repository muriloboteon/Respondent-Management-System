import { useRef, useState, type ClipboardEvent, type CSSProperties } from 'react'
import { isMultiCell } from '../import/spreadsheetPaste'
import { NAME_RULE, PHONE_RULE, emailRule, type RespondentTableMeta } from '../table/respondentsTable'
import { useCellStart, useInlineEdit, type TextRule } from './EditableCell'
import { CELL_START, SELECT_COL_ID, cellFrom, focusAfterEdit, focusCell, revealCell } from './gridCells'
import { Icon } from './Icon'
import { useHoverTooltip } from './Tooltip'

/** `data-row` of the entry row's cells. */
export const ENTRY_ROW_ID = '__entry'

/** CELL_START detail for a single pasted value: the edit opens with it, to be saved with Enter. */
const PASTE_PREFIX = 'paste:'

export interface EntryColumn {
  id: string
  className: string
  style?: CSSProperties
  tabIndex: number
}

/**
 * A text cell of the entry row. A click, Enter or typing opens the field, like the other cells.
 * Saving the name adds the respondent: Tab then moves on to their next cell, Enter stays in the
 * entry row for the next one.
 */
function EntryCell({ colId, label, value, rule, addHint, onCommit }: {
  colId: string
  label: string
  value: string
  rule: TextRule
  /** While empty, the cell shows a + with this tooltip (shown on hovering the cell). */
  addHint?: string
  /** Returns the new respondent's row id when the save added one. */
  onCommit: (next: string) => string | undefined
}) {
  const display = useRef<HTMLDivElement>(null)
  const plus = useRef<HTMLSpanElement>(null)
  const cell = useRef<HTMLElement | null>(null)
  const { tooltip, show, hide } = useHoverTooltip()
  const added = useRef<string | null>(null)
  const { start, cancel, inputProps, hint } = useInlineEdit(
    value,
    (next) => {
      added.current = onCommit(next) ?? null
    },
    (how) => {
      const id = added.current
      added.current = null
      const addedCell = id ? document.querySelector<HTMLElement>(`.td[data-row="${CSS.escape(id)}"][data-col="${colId}"]`) : null
      if (addedCell) revealCell(addedCell)
      const next = addedCell && how === 'tab' ? cellFrom(addedCell, 'right') : null
      if (next) focusCell(next)
      else focusAfterEdit(cell.current, how)
    },
    rule,
  )
  const begin = (key: string) => {
    cell.current = display.current?.closest<HTMLElement>('.td') ?? null
    added.current = null
    if (key.startsWith(PASTE_PREFIX)) return start(key.slice(PASTE_PREFIX.length))
    start(key === 'Backspace' || key === 'Delete' ? '' : key.length === 1 ? key : undefined)
  }
  useCellStart(display, begin)

  if (inputProps)
    return (
      <>
        <input
          {...inputProps}
          type={colId === 'email' ? 'email' : colId === 'phone' ? 'tel' : 'text'}
          aria-label={label}
          // Several cells pasted while typing: the edit gives way to the paste (see EntryRow).
          onPaste={(e) => isMultiCell(e.clipboardData.getData('text/plain')) && cancel()}
        />
        {hint}
      </>
    )
  return (
    <div
      ref={display}
      className="cell-edit"
      onClick={() => begin('click')}
      onMouseEnter={() => addHint && !value && plus.current && show(plus.current, addHint)}
      onMouseLeave={hide}
    >
      {value ? (
        <span className="cell-main">{value}</span>
      ) : (
        addHint && (
          <span ref={plus} className="entry-add" aria-hidden="true">
            <Icon name="plus" />
          </span>
        )
      )}
      {tooltip}
    </div>
  )
}

/**
 * The last row of the table, empty like a spreadsheet's next free row, where respondents are
 * added: type a name (and email or phone) or paste rows copied from Excel. Pasted cells fill the columns from the pasted
 * cell on (see onPasteRows); a single value opens that cell's field with it.
 */
export function EntryRow({ columns, numbered, headTabIndex, meta }: {
  columns: EntryColumn[]
  /** The row number has its own first column (FEATURES.rowNumberColumn), not a place in the Respondent cell. */
  numbered: boolean
  /** The row number cell's tabIndex: the arrow keys reach it, as in the rows above. */
  headTabIndex: number
  meta: RespondentTableMeta
}) {
  /** Email and phone typed before the name; the respondent is added once the name is saved. */
  const [draft, setDraft] = useState<{ email?: string; phone?: string }>({})
  const columnIds = columns.map((c) => c.id)

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement
    const td = target.closest<HTMLElement>('.td[data-col]')
    if (!td) return
    const text = e.clipboardData.getData('text/plain')
    const multi = isMultiCell(text)
    // One value pasted while typing goes into the field as usual.
    if (target.matches('input') && !multi) return
    e.preventDefault()
    if (!text.trim()) return
    if (!multi) {
      td.querySelector(':scope > .cell-edit')?.dispatchEvent(new CustomEvent(CELL_START, { detail: PASTE_PREFIX + text.trim() }))
      return
    }
    meta.onPasteRows(text, columnIds.slice(columnIds.indexOf(td.dataset.col!)))
    // Rows with issues open a dialog, which puts focus back here when it closes.
    requestAnimationFrame(() => !document.querySelector('dialog[open]') && td.focus())
  }

  const cellFor = (id: string) => {
    if (id === 'respondent')
      return (
        <>
          {/* The next row number, like a spreadsheet's next free row. */}
          {!numbered && (
            <span className="row-select">
              <span className="row-num" aria-hidden="true" />
            </span>
          )}
          <EntryCell
            colId={id}
            label="Name of a new respondent"
            value=""
            rule={NAME_RULE}
            addHint="Add a respondent or paste your data"
            onCommit={(name) => {
              if (!name) return undefined
              const added = meta.onAddRespondent({ name, email: draft.email, phone: draft.phone, segments: {} })
              setDraft({})
              return added
            }}
          />
        </>
      )
    if (id === 'email' || id === 'phone')
      return (
        <EntryCell
          colId={id}
          label={`${id === 'email' ? 'Email' : 'Phone'} of a new respondent`}
          value={draft[id] ?? ''}
          rule={id === 'email' ? emailRule((v) => meta.emailTaken(v)) : PHONE_RULE}
          onCommit={(v) => {
            setDraft((d) => ({ ...d, [id]: v || undefined }))
            return undefined
          }}
        />
      )
    return null
  }

  return (
    <div role="row" className="tr entry-row" aria-label="New respondent: type, or paste rows from a spreadsheet" onPaste={onPaste}>
      {numbered && (
        <div role="gridcell" className="row-head" data-row={ENTRY_ROW_ID} data-col={SELECT_COL_ID} tabIndex={headTabIndex}>
          <span className="row-num" aria-hidden="true" />
        </div>
      )}
      {columns.map((c) => (
        <div
          key={c.id}
          role={c.id === 'respondent' ? 'rowheader' : 'gridcell'}
          data-row={ENTRY_ROW_ID}
          data-col={c.id}
          tabIndex={c.tabIndex}
          className={c.className}
          style={c.style}
        >
          {cellFor(c.id)}
        </div>
      ))}
    </div>
  )
}
