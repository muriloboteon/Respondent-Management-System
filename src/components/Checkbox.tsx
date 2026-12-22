import { Checkbox as DsCheckbox } from '@discuss-ds/ui'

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

/** The DS Checkbox (a 16px Radix button), centred in a 24px slot (.checkbox). */
export function Checkbox({ checked, indeterminate = false, onCheckedChange, ...props }: CheckboxProps) {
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
