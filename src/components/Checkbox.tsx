import { Checkbox as DsCheckbox } from '@discuss-ds/ui'
import { useEffect, useRef } from 'react'
import { useTableStyle } from '../prototype/tableStyle'

type CheckboxProps = {
  checked: boolean
  /** Partly selected (e.g. "select all" with only some rows picked). Shown only while unchecked. */
  indeterminate?: boolean
  /** The new state: a click on an indeterminate box checks it. */
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  id?: string
  tabIndex?: number
  'aria-label'?: string
}

/**
 * A checkbox in a 24px slot (.checkbox), in the style picked in Prototype states (Table style):
 * the prototype's own or the DS Checkbox. Both keep the same footprint, so layouts don't move.
 */
export function Checkbox(props: CheckboxProps) {
  return useTableStyle() === 'ds' ? <DsStyleCheckbox {...props} /> : <PrototypeCheckbox {...props} />
}

/** The DS Checkbox (a 16px Radix button), centred in the slot. */
function DsStyleCheckbox({ checked, indeterminate = false, onCheckedChange, ...props }: CheckboxProps) {
  return (
    <span className="checkbox">
      <DsCheckbox
        {...props}
        checked={checked ? true : indeterminate ? 'indeterminate' : false}
        onCheckedChange={onCheckedChange && ((next) => onCheckedChange(next === true))}
      />
    </span>
  )
}

/**
 * The prototype's checkbox (24px frame: empty, mixed, selected). The mixed and selected icons come
 * from the DS and are painted in the primary color (see .checkbox-icon). A transparent native
 * input sits on top, so keyboard, labels and screen readers work as usual.
 */
function PrototypeCheckbox({ checked, indeterminate = false, onCheckedChange, ...props }: CheckboxProps) {
  const ref = useRef<HTMLInputElement>(null)
  const mixed = indeterminate && !checked
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = mixed
  }, [mixed])

  return (
    <span className="checkbox">
      <input ref={ref} type="checkbox" checked={checked} onChange={(e) => onCheckedChange?.(e.target.checked)} {...props} />
      <span className="checkbox-box" aria-hidden="true">
        {checked ? (
          <span className="checkbox-icon is-checked" />
        ) : mixed ? (
          <span className="checkbox-icon is-mixed" />
        ) : (
          <span className="checkbox-empty" />
        )}
      </span>
    </span>
  )
}
