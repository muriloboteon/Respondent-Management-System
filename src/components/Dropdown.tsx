import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useDismiss } from '../hooks/useDismiss'
import { anchorFor, useAnchoredPosition } from './FloatingMenu'
import { Icon } from './Icon'

/**
 * A labelled single-choice field: a trigger shaped like a text field opens the app's own option
 * menu (the same one as the table's single-choice cells), not the browser's native list.
 */
export function Dropdown<T extends string>({ label, value, placeholder = 'Select', options, renderOption = (v) => v, onChange }: {
  label: string
  /** Unset shows the placeholder. */
  value: T | undefined
  placeholder?: string
  options: readonly T[]
  /** How an option shows in the field and in the list, e.g. as a status tag. Plain text by default. */
  renderOption?: (option: T) => ReactNode
  onChange: (next: T) => void
}) {
  const id = useId()
  const anchorKey = `dropdown-${id}`
  const [open, setOpen] = useState(false)

  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
    }
  }

  return (
    <div className="dropdown-field">
      <label htmlFor={`${id}-trigger`} className="form-label">{label}</label>
      <button
        id={`${id}-trigger`}
        type="button"
        className="select dropdown-trigger"
        data-menu-anchor={anchorKey}
        data-open={open || undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onTriggerKey}
      >
        <span className="dropdown-value">{value === undefined ? <span className="dropdown-placeholder">{placeholder}</span> : renderOption(value)}</span>
      </button>
      {open &&
        createPortal(
          <DropdownMenu
            label={label}
            anchorKey={anchorKey}
            value={value}
            options={options}
            renderOption={renderOption}
            onPick={(next) => next !== value && onChange(next)}
            onClose={(restoreFocus) => {
              setOpen(false)
              if (restoreFocus) anchorFor(anchorKey)?.focus()
            }}
          />,
          document.body,
        )}
    </div>
  )
}

function DropdownMenu<T extends string>({ label, anchorKey, value, options, renderOption, onPick, onClose }: {
  label: string
  anchorKey: string
  value: T | undefined
  options: readonly T[]
  renderOption: (option: T) => ReactNode
  onPick: (next: T) => void
  onClose: (restoreFocus: boolean) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  // The trigger toggles the menu itself, so a press on it isn't an outside press.
  useDismiss(true, `.menu, [data-menu-anchor="${anchorKey}"]`, (reason) => onClose(reason === 'escape'))
  useAnchoredPosition(ref, anchorKey, 'start', true)
  useLayoutEffect(() => {
    const current = ref.current!.querySelector<HTMLElement>('[aria-checked="true"]') ?? ref.current!.querySelector<HTMLElement>('.menu-item')
    current?.focus({ preventScroll: true })
  }, [])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Tab') {
      onClose(false)
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = Array.from(ref.current!.querySelectorAll<HTMLButtonElement>('.menu-item'))
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }

  return (
    <div ref={ref} className="menu cell-menu dropdown-menu" role="menu" aria-label={label} onKeyDown={onKeyDown}>
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          role="menuitemradio"
          aria-checked={opt === value}
          className="menu-item"
          onClick={() => {
            onPick(opt)
            onClose(true)
          }}
        >
          <span className="menu-item-label">{renderOption(opt)}</span>
          <span className="menu-check">{opt === value && <Icon name="check" />}</span>
        </button>
      ))}
    </div>
  )
}
