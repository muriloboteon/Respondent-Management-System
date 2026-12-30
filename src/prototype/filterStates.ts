import { newCondition, type Condition } from '../filters/filters'
import { DEFAULT_VIEW_STATE, type ViewState } from '../views/views'
import type { ScenarioId } from './scenarios'

/**
 * Prototype-only: the "Filters" states (see scenarios.ts). Each one is a setup of the table, so it
 * looks the same in both versions of the filters. Apart from "No results", all of them match someone.
 */
const withFilters = (conditions: Condition[], rest?: Partial<ViewState>): ViewState => ({ ...DEFAULT_VIEW_STATE, ...rest, conditions })

const FILTER_STATES: Partial<Record<ScenarioId, ViewState>> = {
  'filters-one': withFilters([newCondition('consent', ['Signed'])]),
  // Enough chips for a second row, whichever side panels are open
  'filters-many': withFilters([
    newCondition('gender', ['Female', 'Male']),
    newCondition('age', ['55+'], 'is_not'),
    newCondition('country', ['Brazil', 'China'], 'is_not'),
    newCondition('live', ['Completed', 'Not completed']),
    newCondition('tech', ['Attempted'], 'is_not'),
    newCondition('source', ['Panel Recruit'], 'is_not'),
    newCondition('prior', ['false']),
    newCondition('role', ['Backup'], 'is_not'),
    newCondition('addedOn', ['365']),
  ]),
  'filters-long': withFilters([
    newCondition('reason', ['Recommendation from friends, family or colleagues']),
    newCondition('country', ['Dominican Republic', 'United Kingdom', 'United States of America', 'South Africa', 'Costa Rica']),
  ]),
  'filters-operators': withFilters([
    newCondition('gender', ['Male']),
    newCondition('tech', ['Attempted'], 'is_not'),
    newCondition('name', ['a']),
    newCondition('pid', ['99'], 'not_contains'),
    newCondition('addedOn', ['2026-09-01', '2026-10-15'], 'between'),
    newCondition('lastActivity', [], 'not_set'),
  ]),
  'filters-hidden-column': withFilters([newCondition('consent', ['Signed'])], { columnVisibility: { consent: false } }),
  // Neither repeat respondent in the sample is a backup.
  'filters-no-results': withFilters([newCondition('prior', ['true']), newCondition('role', ['Backup'])]),
  'filters-long-list': withFilters([]),
}

/** The property whose values "Long list open" shows. */
export const LONG_LIST_PROP = 'country'

export const filterStateOf = (id: ScenarioId): ViewState | undefined => FILTER_STATES[id]
