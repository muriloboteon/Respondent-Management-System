import type { Condition } from '../filters/filters'
import { NOT_SET } from '../filters/properties'
import { navigate } from '../study/router'

/*
 * "View in grid" from the overview: opens the respondents grid filtered to one audience, or to the
 * people in no audience. The filter is handed over in this tab's session storage and taken once.
 */
const KEY = 'respondent-hub:drawer-2:audience-grid-filter'

/** Opens the grid filtered to an audience's people; `null` for the people in no audience. */
export function viewInGrid(audienceId: string | null) {
  try {
    sessionStorage.setItem(KEY, audienceId ?? NOT_SET)
  } catch {
    // Storage can be unavailable; the grid then opens unfiltered.
  }
  navigate({ name: 'respondents' })
}

/** The last take, so a second call right after (React runs state initializers twice in dev) gets the same. */
let last: { at: number; condition: Condition | null } | null = null

/** The audience filter handed over by "View in grid", once; null when there is none. */
export function takeAudienceFilter(): Condition | null {
  if (last && Date.now() - last.at < 1000) return last.condition
  let value: string | null = null
  try {
    value = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
  } catch {
    // Storage unavailable: nothing was handed over.
  }
  const condition: Condition | null = value ? { id: `audience-${Date.now()}`, prop: 'audiences', mode: 'is', values: [value] } : null
  last = { at: Date.now(), condition }
  return condition
}
