import type { SegmentKey, SegmentValues } from '@data/respondents'
import { Icon } from '../components/Icon'
import { ZONE_NAMES, criteriaEntries, segmentLabel } from './model'

/** How a value reads in the picker and in chips: zones get their name after the code. */
export const valueLabel = (key: SegmentKey, value: string) => (key === 'zone' && ZONE_NAMES[value] ? `${value} · ${ZONE_NAMES[value]}` : value)

/** The criteria as removable chips: "Gender: Female", one per segment. */
export function CriteriaChips({ criteria, onRemove }: { criteria: SegmentValues; onRemove?: (key: SegmentKey) => void }) {
  const entries = criteriaEntries(criteria)
  if (entries.length === 0) return null
  return (
    <ul className="chip-list" aria-label="Criteria">
      {entries.map(([key, values]) => {
        const text = `${segmentLabel(key)}: ${values.map((v) => valueLabel(key, v)).join(', ')}`
        return (
          <li key={key} className={onRemove ? 'tag removable' : 'tag'}>
            {text}
            {onRemove && (
              <button type="button" className="chip-remove" aria-label={`Remove ${text}`} onClick={() => onRemove(key)}>
                <Icon name="x" small />
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
