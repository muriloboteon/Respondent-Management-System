import { useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { InlineEdit } from '@discuss-ds/ui'
import { OptionsMenu, ruleError, type MenuStart, type OptionsProps, type TextRule } from './EditableCell'
import { Icon } from './Icon'

/*
 * The respondent panel's fields, with the table's rules, menus and autosave (see EditableCell). Text is
 * the design system's InlineEdit. Each value is a button: one click edits it, Tab moves between them.
 */

/** A field: its name above its value, as in Jira's work item panel. */
export function PanelRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="pf-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/** A value that isn't edited. `empty`: said in words because there is no value ("Not set", "Not shared"). */
export function PanelValue({ empty = false, title, children }: { empty?: boolean; title?: string; children: ReactNode }) {
  return <span className={empty ? 'pf-static is-empty' : 'pf-static'} title={title}>{children}</span>
}

/**
 * A text value: the design system's InlineEdit as shipped, in the panel's text size. Enter or leaving
 * the field saves, Escape cancels; a value that breaks the rule keeps the field open with the error.
 */
export function PanelText({ label, value, rule, readOnly, wraps = false, className = '', textClassName = 'text-body-small pf-answer', onCommit }: {
  label: string
  value: string
  rule: TextRule
  readOnly: boolean
  /** A long value shows whole, on as many lines as it needs. It is still one line of text, as in the table's cell. */
  wraps?: boolean
  /** Position only: the field keeps the design system's look. */
  className?: string
  textClassName?: string
  onCommit: (next: string) => void
}) {
  if (readOnly) return <PanelValue empty={!value}>{value || 'Not set'}</PanelValue>
  const clean = (draft: string) => draft.replace(/\s*\n\s*/g, ' ').trim()
  return (
    <InlineEdit
      aria-label={label}
      className={`w-full ${className}`}
      textClassName={value ? textClassName : `${textClassName} is-empty`}
      multiline={wraps}
      submitOnEnter={wraps}
      // On one line, a long value is cut off at the panel's edge
      title={wraps ? undefined : value || undefined}
      placeholder="Not set"
      // The muted tone is under 4.5:1 on the hover background
      placeholderTone="regular"
      value={value}
      validate={(draft) => (clean(draft) === value ? null : ruleError(rule, clean(draft), true))}
      onValueChange={(draft) => clean(draft) !== value && onCommit(clean(draft))}
      onKeyDown={(e) => {
        // Escape cancels the edit without also closing the panel
        if (e.key === 'Escape' && (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) e.stopPropagation()
      }}
    />
  )
}

/** One choice or more from a list. `children`: how the value shows; "Not set" without one. */
export function PanelOptions({ readOnly, children, ...props }: OptionsProps & { readOnly: boolean; children?: ReactNode }) {
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState<MenuStart | null>(null)
  const empty = props.value.length === 0

  if (readOnly) return <PanelValue empty={empty}>{empty ? 'Not set' : children}</PanelValue>
  return (
    <>
      <button
        ref={button}
        type="button"
        className="pf-value"
        data-menu-anchor={props.anchorKey}
        data-open={open ? 'true' : undefined}
        aria-label={`${props.label}: ${empty ? 'not set' : props.value.join(', ')}. Change`}
        aria-haspopup="menu"
        aria-expanded={!!open}
        onClick={() => setOpen(open ? null : { query: '', toClear: false })}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowDown' || open) return
          e.preventDefault()
          setOpen({ query: '', toClear: false })
        }}
      >
        {empty ? <span className="pf-text is-empty">Not set</span> : children}
        <Icon name="caretDown" />
      </button>
      {open &&
        createPortal(
          <OptionsMenu
            {...props}
            wholeTrigger
            start={open}
            onClose={(restoreFocus) => {
              setOpen(null)
              if (restoreFocus) button.current?.focus()
            }}
          />,
          document.body,
        )}
    </>
  )
}
