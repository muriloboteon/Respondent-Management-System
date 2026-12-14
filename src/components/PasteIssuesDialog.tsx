import { useEffect, useMemo, useRef, useState } from 'react'
import type { Respondent } from '@data/respondents'
import { ISSUE_HEADER, checkRows, createRespondents, toClipboardTable, type Mapping } from '../import/spreadsheetPaste'
import { Icon } from './Icon'

/** Rows listed at most; the others are still checked and copied. */
const LIST_LIMIT = 300

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

interface Props {
  /** Pasted rows, by position: `mapping[i]` is what column i fills. */
  rows: string[][]
  mapping: Mapping
  /** The table column each pasted column went to, for the copied header row. */
  labels: string[]
  existing: readonly Respondent[]
  onAdd: (added: Respondent[]) => void
  onClose: () => void
}

/**
 * Shown when rows pasted in the entry row have issues (a duplicate email, an empty name…); rows
 * without issues are added straight away and never open it. Nothing is added until the user picks
 * an action: "Add" adds the rows that are ready and skips the others. Name and email can be fixed
 * here; for many rows, "Copy rows with issues" puts them on the clipboard, with an Issue column,
 * to fix in the spreadsheet and paste again.
 */
export function PasteIssuesDialog({ rows, mapping, labels, existing, onAdd, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [cells, setCells] = useState(rows)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const checked = useMemo(() => checkRows(cells, mapping, existing), [cells, mapping, existing])
  // The rows that had issues when the dialog opened; fixed ones stay in the list, marked Ready.
  const [listed] = useState(() => checkRows(rows, mapping, existing).flatMap((c, i) => (c.errors.length ? [i] : [])))
  const open = listed.filter((i) => checked[i].errors.length)
  const ready = checked.filter((c) => c.draft).length
  const duplicatesOnly = open.length > 0 && open.every((i) => checked[i].duplicate && checked[i].errors.length === 1)
  const nameCol = mapping.indexOf('name')
  const emailCol = mapping.indexOf('email')

  useEffect(() => {
    const dialog = dialogRef.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useEffect(() => {
    if (copyState === 'idle') return
    const timer = window.setTimeout(() => setCopyState('idle'), 2500)
    return () => window.clearTimeout(timer)
  }, [copyState])

  const edit = (row: number, col: number, value: string) =>
    setCells((c) => c.map((r, i) => (i === row ? r.map((v, j) => (j === col ? value : v)) : r)))
  const copy = async () => {
    const cols = mapping.flatMap((f, i) => (f ? [i] : []))
    const table = [
      [...cols.map((i) => labels[i]), ISSUE_HEADER],
      ...open.map((i) => [...cols.map((c) => cells[i][c] ?? ''), checked[i].errors.join('; ')]),
    ]
    try {
      await navigator.clipboard.writeText(toClipboardTable(table))
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }
  const add = () => onAdd(createRespondents(checked.flatMap((c) => (c.draft ? [c.draft] : [])), existing))

  const title = !open.length
    ? 'All rows are ready'
    : duplicatesOnly
      ? plural(open.length, 'duplicate email')
      : `${plural(open.length, 'row')} ${open.length === 1 ? 'needs' : 'need'} attention`
  const copyLabel = copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Couldn’t copy' : `Copy ${plural(open.length, 'row')} with issues`

  return (
    <dialog
      ref={dialogRef}
      className="modal modal-issues"
      aria-labelledby="issues-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="modal-head">
        <div>
          <h2 id="issues-title">{title}</h2>
          <p className="modal-sub">
            {open.length ? 'Rows with issues won’t be added. Fix them here or copy them to your spreadsheet.' : 'Every pasted row can be added.'}
          </p>
        </div>
        <button type="button" className="icon-btn bordered" aria-label="Close" onClick={onClose}>
          <Icon name="x" />
        </button>
      </div>

      <div className="modal-body import-scroll">
        <table className="import-table issues-table">
          <thead>
            <tr>
              <th scope="col" className="col-num">Row</th>
              {nameCol >= 0 && <th scope="col">Name</th>}
              {emailCol >= 0 && <th scope="col">Email</th>}
              <th scope="col" className="col-status">Issue</th>
            </tr>
          </thead>
          <tbody>
            {listed.slice(0, LIST_LIMIT).map((i) => {
              const { errors } = checked[i]
              return (
                <tr key={i} className={errors.length ? 'has-error' : undefined}>
                  <td className="col-num">{i + 1}</td>
                  {[nameCol, emailCol].filter((col) => col >= 0).map((col) => (
                    <td key={col}>
                      <input
                        className="cell-input"
                        value={cells[i][col] ?? ''}
                        aria-label={`${col === nameCol ? 'Name' : 'Email'}, row ${i + 1}`}
                        onChange={(e) => edit(i, col, e.target.value)}
                      />
                    </td>
                  ))}
                  <td className="col-status">
                    {errors.length ? (
                      <ul className="row-errors">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
                    ) : (
                      <span className="tag tag-ok"><span className="dot" aria-hidden="true" />Ready</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {listed.length > LIST_LIMIT && (
          <p className="paste-zone-hint">Showing the first {LIST_LIMIT} of {listed.length} rows. Copy them to fix the rest in your spreadsheet.</p>
        )}
      </div>

      <div className="modal-foot">
        <span className="modal-summary" aria-live="polite">
          <strong>{ready} ready to add</strong>
          {open.length > 0 && ` · ${open.length} won’t be added`}
        </span>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          {open.length > 0 && (
            <button type="button" className="btn btn-outline" onClick={copy}>
              <Icon name={copyState === 'copied' ? 'check' : 'copy'} />
              <span aria-live="polite">{copyLabel}</span>
            </button>
          )}
          <button type="button" className="btn btn-primary" disabled={!ready} onClick={add}>
            {ready ? `Add ${plural(ready, 'respondent')}` : 'Add respondents'}
          </button>
        </div>
      </div>
    </dialog>
  )
}
