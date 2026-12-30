import { useState } from 'react'
import type { Respondent } from '@data/respondents'
import { matchesFilters, newCondition, testCondition, type Condition, type Filters } from './filters'
import { NOT_SET, choicesFor, type PropertyDef } from './properties'

/** Without a filter yet, nothing reads as chosen (dates would otherwise start at "the last 30 days"). */
export const draftOf = (prop: PropertyDef, condition: Condition | undefined): Condition => condition ?? { ...newCondition(prop.id), values: [] }

export interface FacetProps {
  prop: PropertyDef
  /** This property's filter, if it has one (it may still be missing its values). */
  condition: Condition | undefined
  filters: Filters
  data: readonly Respondent[]
  /** Scales a count in the loaded sample to the whole project, like the other counts. */
  toProject: (sampleCount: number) => number
  onSet: (condition: Condition) => void
}

/** One property's values, their order and their counts, for the filters panel and the popover alike. */
export function useFacet({ prop, condition, filters, data, toProject, onSet }: FacetProps) {
  const draft = draftOf(prop, condition)
  const set = (values: string[]) => onSet({ ...draft, values })
  const toggle = (v: string) => set(draft.values.includes(v) ? draft.values.filter((x) => x !== v) : [...draft.values, v])

  // Counts are taken alongside the search and the other filters, without this property's own filter.
  const others: Filters = { query: filters.query, conditions: filters.conditions.filter((c) => c.prop !== prop.id) }
  const base = data.filter((r) => matchesFilters(r, others))
  // One choice on its own: "is" for list values, the current mode for "in the last N days".
  const countFor = (v: string) =>
    toProject(base.filter((r) => testCondition(r, { ...draft, mode: prop.type === 'date' ? draft.mode : 'is', values: [v] })).length)

  // List order is set when the values open and then stays put, so ticking never moves a value:
  // the ticked values first, then the most common, with "Not set" last. Yes / no keep their order.
  const [order] = useState(() => {
    const choices = choicesFor(prop)
    if (prop.type !== 'single' && prop.type !== 'multi') return choices
    const rank = ([v]: [string, string]) => (v === NOT_SET ? 2 : draft.values.includes(v) ? 0 : 1)
    return [...choices].sort((a, b) => rank(a) - rank(b) || countFor(b[0]) - countFor(a[0]))
  })

  return { draft, set, toggle, countFor, order }
}
