import { Button, Input, Label } from '@discuss-ds/ui'
import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useDismiss } from '../hooks/useDismiss'
import { inOptionOrder, type BulkField } from '../table/bulkFields'
import { CUSTOM_VALUE_MAX } from '../table/customColumns'
import type { BulkMode } from '../table/useBulkEdit'
import { OptionsMenu, type OptionsProps } from './EditableCell'
import { anchorFor, useAnchoredPosition } from './FloatingMenu'
import { Icon } from './Icon'
import { keepTabInside } from './keepTabInside'

/** The Edit button of the bulk actions, which the popover opens over. */
export const BULK_EDIT_ANCHOR = 'bulk-edit'

const MODES: Array<{ label: string; mode: BulkMode; clears?: boolean }> = [
  { label: 'Add to current values', mode: 'add' },
  { label: 'Replace current values', mode: 'replace' },
  { label: 'Remove from current values', mode: 'remove' },
  { label: 'Clear all values', mode: 'replace', clears: true },
]

/** Matches no option, so "Not set" can be picked before there is a value. */
const NO_CHOICE = ['\0']

/**
 * Sets one column's value on the picked respondents: the column, then its value, with the same options
 * as the column's cells. Columns that take several values also ask what happens to the current ones.
 * Nothing changes until the button, which says how many respondents it updates.
 */
export function BulkEditPopover({ fields, count, onUpdate, onClose }: {
  fields: readonly BulkField[]
  /** Respondents picked. */
  count: number
  onUpdate: (field: BulkField, mode: BulkMode, values: string[]) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLFormElement>(null)
  const [field, setField] = useState<BulkField | null>(null)
  const [mode, setMode] = useState(MODES[0])
  /** Null until a value is chosen; an empty list clears the column. */
  const [values, setValues] = useState<string[] | null>(null)
  const [text, setText] = useState('')

  const close = (restoreFocus: boolean) => {
    onClose()
    if (restoreFocus) anchorFor(BULK_EDIT_ANCHOR)?.focus()
  }
  // Its own menus open outside of it, over the page.
  useDismiss(true, `.bulk-edit-pop, .cell-menu, [data-menu-anchor="${BULK_EDIT_ANCHOR}"]`, (reason) => close(reason === 'escape'))
  useAnchoredPosition(ref, BULK_EDIT_ANCHOR, 'start')
  useLayoutEffect(() => {
    ref.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
  }, [])

  const clears = field?.kind === 'many' && !!mode.clears
  const next = !field ? null : clears ? [] : field.kind === 'text' ? (text.trim() ? [text.trim()] : []) : values
  const ready = !!next && (field?.kind !== 'many' || clears || next.length > 0)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!field || !next || !ready) return
    onUpdate(field, field.kind === 'many' ? mode.mode : 'replace', next)
    close(true)
  }

  return createPortal(
    <form ref={ref} className="bulk-edit-pop" role="dialog" aria-label="Edit selected respondents" onSubmit={submit} onKeyDown={keepTabInside}>
      <PickField
        name="Column"
        anchorKey="bulk-edit-column"
        placeholder="Choose a column"
        value={field ? [field.label] : []}
        options={fields.map((f) => f.label)}
        search={{ label: 'Search columns' }}
        onCommit={([label]) => {
          setField(fields.find((f) => f.label === label) ?? null)
          setMode(MODES[0])
          setValues(null)
          setText('')
        }}
      />
      {field?.kind === 'many' && (
        <PickField
          name="Action"
          anchorKey="bulk-edit-mode"
          value={[mode.label]}
          options={MODES.map((m) => m.label)}
          onCommit={([label]) => setMode(MODES.find((m) => m.label === label) ?? MODES[0])}
        />
      )}
      {field?.kind === 'text' && (
        <Input
          label="Value"
          value={text}
          maxLength={CUSTOM_VALUE_MAX}
          placeholder="Leave blank to clear"
          autoComplete="off"
          onChange={(e) => setText(e.target.value)}
        />
      )}
      {field && field.kind !== 'text' && !clears && (
        <PickField
          key={field.id}
          name={field.kind === 'many' ? 'Values' : 'Value'}
          anchorKey="bulk-edit-value"
          placeholder={field.kind === 'many' ? 'Choose values' : 'Choose a value'}
          value={values ?? (field.kind === 'many' ? [] : NO_CHOICE)}
          shown={values ? values.join(', ') || (field.kind === 'many' ? undefined : 'Not set') : undefined}
          options={field.options ?? []}
          multi={field.kind === 'many'}
          describe={field.describe}
          search={field.search}
          emptyLabel={field.kind === 'one' && field.clearable ? 'Not set' : undefined}
          onCommit={(picked) => setValues(field.kind === 'many' ? inOptionOrder(field, picked) : picked)}
        />
      )}
      <div className="bulk-edit-actions">
        <Button type="button" variant="ghost" onClick={() => close(true)}>
          Cancel
        </Button>
        <Button type="submit" disabled={!ready}>
          Update {count} respondent{count === 1 ? '' : 's'}
        </Button>
      </div>
    </form>,
    document.body,
  )
}

/** A choice in the form: the design system's outline button, over the same menu as the table's cells. */
function PickField({ name, placeholder, shown, ...props }: Omit<OptionsProps, 'label'> & {
  name: string
  placeholder?: string
  /** What the button says; the value itself when left out. */
  shown?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const id = `${props.anchorKey}-field`
  const value = shown ?? (props.value === NO_CHOICE ? '' : props.value.join(', '))
  return (
    <div className="bulk-edit-field">
      <Label htmlFor={id}>{name}</Label>
      <Button
        id={id}
        type="button"
        variant="outline"
        className="w-full justify-between"
        data-menu-anchor={props.anchorKey}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="bulk-edit-value">{value || placeholder}</span>
        <Icon name="caretDown" />
      </Button>
      {open &&
        createPortal(
          <OptionsMenu
            {...props}
            label={name}
            wholeTrigger
            start={{ query: '', toClear: false }}
            onClose={(restoreFocus) => {
              setOpen(false)
              if (restoreFocus) document.getElementById(id)?.focus()
            }}
          />,
          document.body,
        )}
    </div>
  )
}
