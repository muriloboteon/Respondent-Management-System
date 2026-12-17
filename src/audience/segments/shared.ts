import { SEGMENTS, type SegmentKey, type SegmentValues } from '@data/respondents'
import { CRITERIA_SEGMENTS, criteriaEntries, valueLabel } from '../model'

/*
 * What the segment picker uses: the segments a profile can use (the project's Demographic
 * ones), their names and options, and how a pick changes the profile's values.
 */

export { CRITERIA_SEGMENTS, criteriaEntries, valueLabel }

export interface SegmentsProps {
  /** Values per segment. Within a segment any value counts; across segments all must match. */
  value: SegmentValues
  onChange: (next: SegmentValues) => void
}

const def = (key: SegmentKey) => SEGMENTS.find((s) => s.key === key)!

/** The segment's short name when it has one (used across the app), else its label. */
export const segmentName = (key: SegmentKey) => def(key).shortLabel ?? def(key).label
export const optionsOf = (key: SegmentKey): readonly string[] => def(key).options

/** The values in the segment's own option order. */
export const inOrder = (key: SegmentKey, values: readonly string[]) => optionsOf(key).filter((o) => values.includes(o))

/** Adds or removes one value of a segment. */
export function toggleValue(value: SegmentValues, key: SegmentKey, v: string): SegmentValues {
  const picked = value[key] ?? []
  return { ...value, [key]: picked.includes(v) ? picked.filter((x) => x !== v) : inOrder(key, [...picked, v]) }
}

/** "Female, Male" for a segment's picked values. */
export const valuesText = (key: SegmentKey, values: readonly string[]) => values.map((v) => valueLabel(key, v)).join(', ')
