import { Tag as DsTag, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@discuss-ds/ui'
import { useRef, type ReactElement } from 'react'
import type { AiNote } from '../filters/aiFilters'
import { chipParts, isComplete, modesFor, type Condition } from '../filters/filters'
import { getProperty } from '../filters/properties'
import { useTruncated } from '../hooks/useTruncated'
import { FacetOperator } from './FilterPanel'
import { filterChipAnchor } from './FilterPopover'
import { Icon } from './Icon'

/** The design system's tooltip on a part of a chip. Without `text` it has nothing to add and never shows. */
function ChipTip({ text, children }: { text: string | null; children: ReactElement }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        {text !== null && <TooltipContent side="top" className="chip-tip">{text}</TooltipContent>}
      </Tooltip>
    </TooltipProvider>
  )
}

/**
 * Part of the last AI description that couldn't be used ("Not understood: heavy shoppers"): a
 * dashed chip after the filters, so it stays in view with the results; × dismisses it. The tooltip
 * explains.
 */
export function AiNoteChip({ note, onRemove }: { note: AiNote; onRemove: () => void }) {
  return (
    <ChipTip text={note.detail}>
      <span className="chip-note">
        <span className="chip-note-icon" aria-hidden="true">
          <Icon name="sparkle" small />
        </span>
        <span className="v">{note.text}</span>
        <span className="sr-only">. {note.detail}</span>
        <button type="button" aria-label={`Dismiss note: ${note.text}`} onClick={onRemove}>
          <Icon name="x" small />
        </button>
      </span>
    </ChipTip>
  )
}

/** What a filter's chip says: "is" reads "is any of" with several values, and `full` reads it all out. */
export function chipText(condition: Condition) {
  const s = chipParts(condition)
  const op = s.op || (condition.values.length > 1 ? 'is any of' : 'is')
  const full = !isComplete(condition) ? `${s.prop} ${op}` : s.op ? s.full : s.full.replace(`${s.prop}:`, `${s.prop} ${op}`)
  return { prop: s.prop, op, names: s.names, full }
}

/**
 * A filter to read, not to change (a saved view's): the same chip without buttons. It lists its
 * values, as they can't be opened; the tooltip has what doesn't fit. It is the browser's: the views
 * window is a native modal, which would cover the design system's.
 */
export function FilterChipText({ condition }: { condition: Condition }) {
  const { prop, op, names, full } = chipText(condition)
  return (
    <DsTag variant="neutral" className="chip-seg" title={full}>
      <span className="k">{prop}</span>
      <span className="op">{op}</span>
      {condition.mode !== 'not_set' && <span className="v">{names.join(', ')}</span>}
    </DsTag>
  )
}

/**
 * One applied filter in the band, in parts as in Linear: the property, the operator and the values,
 * then ×. The operator opens its menu; the values open where filters are edited (under the chip, or
 * its section in the side panel). The property is fixed, as another one would drop the values. With
 * several values "is" reads "is any of", and past two they are counted ("3 values"). A tooltip has
 * what a part leaves out: a name cut short, or the values counted. It is the design system's Tag, in its accent variant.
 */
export function FilterChip({ condition, opens, open, onOperator, onEdit, onRemove }: {
  condition: Condition
  /** The id of what its values open in. */
  opens: 'filter-popover' | 'filter-panel'
  /** Its values are open under it. */
  open: boolean
  onOperator: (condition: Condition) => void
  onEdit: () => void
  onRemove: () => void
}) {
  const prop = getProperty(condition.prop)
  const { op, full, ...s } = chipText(condition)
  const complete = isComplete(condition)
  const counted = s.names.length > 2
  const values = counted ? `${s.names.length} values` : s.names.join(', ')
  const valueText = complete ? values : prop.type === 'text' ? 'Type a value…' : 'Select…'
  const hasValue = condition.mode !== 'not_set'
  const [propRef, propCut] = useTruncated<HTMLSpanElement>(s.prop)
  const [valueRef, valueCut] = useTruncated<HTMLSpanElement>(hasValue ? valueText : '')
  /** The operator just picked needs a value, so the focus goes to the values and not back to the operator. */
  const toValues = useRef(false)
  return (
    <DsTag variant="neutral" className="chip-seg" role="group" aria-label={full} data-filter-chip={condition.prop}>
      <ChipTip text={propCut ? s.prop : null}>
        <span ref={propRef} className="k">{s.prop}</span>
      </ChipTip>
      {modesFor(prop).length > 1 ? (
        <FacetOperator
          prop={prop}
          condition={condition}
          onSet={(next) => {
            toValues.current = !isComplete(next)
            onOperator(next)
          }}
          onCloseAutoFocus={(e) => {
            if (toValues.current) e.preventDefault()
            toValues.current = false
          }}
          trigger={<button type="button" className="chip-op op" aria-label={`${s.prop}: ${op}. Change operator`}>{op}</button>}
        />
      ) : (
        <span className="op">{op}</span>
      )}
      {hasValue && (
        <ChipTip text={complete && (counted || valueCut) ? s.names.join(', ') : null}>
          <button
            type="button"
            className="chip-val"
            data-menu-anchor={filterChipAnchor(condition.prop)}
            aria-controls={opens}
            aria-haspopup={opens === 'filter-popover' ? 'dialog' : undefined}
            aria-expanded={opens === 'filter-popover' ? open : undefined}
            aria-label={`Edit filter: ${full}`}
            onClick={onEdit}
          >
            <span ref={valueRef} className={complete ? 'v' : 'v is-empty'}>{valueText}</span>
          </button>
        </ChipTip>
      )}
      <button type="button" aria-label={`Remove filter ${s.prop}`} onClick={onRemove}>
        <Icon name="x" small />
      </button>
    </DsTag>
  )
}
