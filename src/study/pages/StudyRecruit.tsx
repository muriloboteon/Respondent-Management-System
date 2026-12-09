import { Button, NumberInput, RadioGroup, RadioGroupFieldItem } from '@discuss-ds/ui'
import { criteriaEntries, otherEntries, valueLabel } from '../../audience/model'
import { segmentName } from '../../audience/segments/shared'
import type { StudyCriteriaValue } from './StudyCriteria'

/*
 * The study builder's Recruit cards around Criteria: where respondents come from (Recruitment method),
 * how many are needed (Quotas), what each one is paid (Incentives) and the Full Service hand-off. They share the criteria card's styles (the ae-* classes).
 */

export type RecruitMethod = 'own' | 'external'
const isMethod = (v: string): v is RecruitMethod => v === 'own' || v === 'external'

/** How many respondents the study needs, in total and per picked criterion value. */
export type StudyQuotasValue = {
  total: number
  /** By criterion ("segment:<key>" or "other:<key>"), then by value. A value left out has no quota. */
  byCriterion: Record<string, Record<string, number>>
}
export const TOTAL_MIN = 1
export const TOTAL_MAX = 500
export const blankStudyQuotas = (): StudyQuotasValue => ({ total: 10, byCriterion: {} })

export function StudyRecruitMethod({ value, onChange }: {
  value: RecruitMethod | null
  onChange: (next: RecruitMethod) => void
}) {
  return (
    <section className="card ae-card" aria-labelledby="study-method-h">
      <div className="ae-card-head">
        <h2 id="study-method-h" className="ae-card-title">Recruitment method</h2>
        <p className="ae-card-help">Choose where respondents come from.</p>
      </div>
      <RadioGroup
        aria-labelledby="study-method-h"
        value={value ?? ''}
        onValueChange={(v) => isMethod(v) && onChange(v)}
        className="rq-methods"
      >
        <RadioGroupFieldItem value="own" label="Own panel" description="Invite people from your Respondent Hub." />
        <RadioGroupFieldItem
          value="external"
          label="External panel"
          description="Panel providers find people who match your criteria."
        />
      </RadioGroup>
    </section>
  )
}

/** A picked criterion, with the values a quota can be set for. */
type QuotaGroup = { id: string; name: string; values: { value: string; label: string }[] }

function quotaGroups(criteria: StudyCriteriaValue): QuotaGroup[] {
  return [
    ...criteriaEntries(criteria.criteria).map(([key, values]) => ({
      id: `segment:${key}`,
      name: segmentName(key),
      values: values.map((v) => ({ value: v, label: valueLabel(key, v) })),
    })),
    ...otherEntries(criteria.otherCriteria).map(([def, values]) => ({
      id: `other:${def.key}`,
      name: def.label,
      values: values.map((v) => ({ value: v, label: v })),
    })),
  ]
}

export function StudyQuotas({ value, onChange, criteria }: {
  value: StudyQuotasValue
  onChange: (next: StudyQuotasValue) => void
  criteria: StudyCriteriaValue
}) {
  const groups = quotaGroups(criteria)

  const setQuota = (groupId: string, v: string, n: number) =>
    onChange({ ...value, byCriterion: { ...value.byCriterion, [groupId]: { ...value.byCriterion[groupId], [v]: n } } })

  return (
    <section className="card ae-card" aria-labelledby="study-quotas-h">
      <div className="ae-card-head">
        <h2 id="study-quotas-h" className="ae-card-title">Quotas</h2>
        <p className="ae-card-help">Set how many respondents you need. Quotas per criterion are optional.</p>
      </div>

      <div className="rq-total">
        <NumberInput
          label="Respondents needed"
          value={value.total}
          min={TOTAL_MIN}
          max={TOTAL_MAX}
          onValueChange={(n) => onChange({ ...value, total: n })}
        />
      </div>

      {groups.length === 0 ? (
        <p className="ae-empty">Pick criteria above to set quotas for each value.</p>
      ) : (
        groups.map((g) => {
          const counts = value.byCriterion[g.id] ?? {}
          // Only the values still picked count: a value removed from the criteria keeps no quota
          const sum = g.values.reduce((s, { value: v }) => s + (counts[v] ?? 0), 0)
          const over = sum > value.total
          const nameId = `rq-${g.id.replace(':', '-')}`
          return (
            <div key={g.id} className="rq-group" role="group" aria-labelledby={nameId}>
              <div className="rq-group-head">
                <span id={nameId} className="rq-group-name">{g.name}</span>
                <span className={over ? 'rq-group-sum is-over' : 'rq-group-sum'}>
                  {sum} of {value.total}
                </span>
              </div>
              <ul className="rq-rows">
                {g.values.map(({ value: v, label }) => (
                  <li key={v} className="rq-row">
                    <span className="rq-row-label">{label}</span>
                    <div className="rq-row-count">
                      <NumberInput
                        aria-label={`${label}, ${g.name}`}
                        value={counts[v] ?? 0}
                        min={0}
                        max={value.total}
                        onValueChange={(n) => setQuota(g.id, v, n)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              {over && (
                <p className="rq-over" role="status">Adds up to more than {value.total} respondents.</p>
              )}
            </div>
          )
        })
      )}
    </section>
  )
}

export const INCENTIVE_MAX = 1000
export const INCENTIVE_DEFAULT = 25
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

/** What each respondent is paid (USD), with the study's total for the respondents needed. */
export function StudyIncentives({ value, onChange, respondents }: {
  value: number
  onChange: (next: number) => void
  respondents: number
}) {
  return (
    <section className="card ae-card" aria-labelledby="study-incentives-h">
      <div className="ae-card-head">
        <h2 id="study-incentives-h" className="ae-card-title">Incentives</h2>
        <p className="ae-card-help">Set what each respondent gets for taking part.</p>
      </div>
      <div className="rq-total">
        <NumberInput
          label="Per respondent"
          unit="USD"
          value={value}
          min={0}
          max={INCENTIVE_MAX}
          onValueChange={onChange}
        />
      </div>
      <p className="ae-card-help" aria-live="polite">
        Total: {usd.format(value * respondents)} for {respondents} {respondents === 1 ? 'respondent' : 'respondents'}
      </p>
    </section>
  )
}

/** Hands the recruit over to the Full Service team. Prototype: the button does nothing yet. */
export function StudyFullService() {
  return (
    <section className="card ae-card rq-help" aria-labelledby="study-full-service-h">
      <div className="ae-card-head">
        <h2 id="study-full-service-h" className="ae-card-title">Need help recruiting?</h2>
        <p className="ae-card-help">Our Full Service team can run the recruit for you, using what you set up here.</p>
      </div>
      <Button variant="outline" className="rq-help-button">Get help from Full Service</Button>
    </section>
  )
}
