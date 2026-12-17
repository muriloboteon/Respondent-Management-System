import { Button, Input, Label } from '@discuss-ds/ui'
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { useDismiss } from '../hooks/useDismiss'
import { CUSTOM_COLUMN_NAME_MAX, DUPLICATE_COLUMN_NAME, customColumnNameError, isColumnNameTaken } from '../table/customColumns'
import { Checkbox } from './Checkbox'
import { anchorFor, useAnchoredPosition } from './FloatingMenu'

/** The "+" at the end of the table's header, which the popover opens under. */
export const ADD_COLUMN_ANCHOR = 'add-column'

/**
 * Adds a column to the end of the table, like Airtable's and Notion's "+" in the header: just a
 * name and whether the column holds PII. PII starts checked, so personal data is protected
 * unless someone says otherwise. Enter creates; Escape or a click outside closes without adding.
 *
 * With `editing`, the same popover edits a custom column from its menu ("Edit column"), under the
 * column's header: its name and PII, as they are now.
 */
export function NewColumnPopover({
  takenNames,
  editing,
  onSave,
  onClose,
}: {
  /** Names of the table's columns: a new column can't repeat one (case ignored). */
  takenNames: readonly string[]
  /** The custom column being edited, as it is now. */
  editing?: { id: string; name: string; pii: boolean }
  onSave: (name: string, pii: boolean) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLFormElement>(null)
  const anchorKey = editing ? `col:${editing.id}` : ADD_COLUMN_ANCHOR
  const [name, setName] = useState(editing?.name ?? '')
  const [pii, setPii] = useState(editing?.pii ?? true)
  // A name another column already has shows its error while typing; an empty name only once Create
  // or Save was tried (then every error follows the typing).
  const [tried, setTried] = useState(false)
  const error = tried ? customColumnNameError(name, takenNames) : isColumnNameTaken(name, takenNames) ? DUPLICATE_COLUMN_NAME : null

  const close = (restoreFocus: boolean) => {
    onClose()
    if (restoreFocus) anchorFor(anchorKey)?.focus()
  }
  useDismiss(true, `.new-column-pop, [data-menu-anchor="${anchorKey}"]`, (reason) => close(reason === 'escape'))
  useAnchoredPosition(ref, anchorKey, 'end')
  useLayoutEffect(() => {
    const input = ref.current?.querySelector<HTMLInputElement>('#new-column-name')
    input?.focus({ preventScroll: true })
    // Editing starts with the whole name selected, ready to type over.
    input?.select()
  }, [])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (customColumnNameError(name, takenNames)) {
      ref.current?.querySelector<HTMLInputElement>('#new-column-name')?.focus()
      return
    }
    onSave(name.trim(), pii)
  }

  return (
    <form ref={ref} className="new-column-pop" role="dialog" aria-label={editing ? 'Edit column' : 'New column'} onSubmit={submit} noValidate>
      <Input
        id="new-column-name"
        label="Column name"
        value={name}
        maxLength={CUSTOM_COLUMN_NAME_MAX}
        placeholder="For example: Company"
        autoComplete="off"
        status={error ? 'error' : 'default'}
        message={error}
        onChange={(e) => setName(e.target.value)}
      />
      {/* The prototype's checkbox (as in the table and the Columns panel), beside the DS label, as the DS checkbox field lays them out */}
      <div className="new-column-pii">
        <Checkbox id="new-column-pii" checked={pii} onChange={(e) => setPii(e.target.checked)} />
        <Label htmlFor="new-column-pii">Contains PII</Label>
      </div>
      <div className="new-column-actions">
        <Button type="button" variant="ghost" onClick={() => close(true)}>
          Cancel
        </Button>
        <Button type="submit">{editing ? 'Save' : 'Create column'}</Button>
      </div>
    </form>
  )
}
