import { useId } from 'react'
import { Label, RadioGroup, RadioGroupFieldItem, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@discuss-ds/ui'
import { PROJECT_SCREENERS } from '../screeners'

/*
 * The study builder's Screener card: reuse a screener the project already has, or create a new one
 * (the builder isn't designed yet, so a placeholder below the card stands in for it). Shares the ae-card styles.
 */

export type ScreenerMode = 'existing' | 'new'
const isMode = (v: string): v is ScreenerMode => v === 'existing' || v === 'new'

export type StudyScreenerValue = { mode: ScreenerMode | null; existingId: string | null }
export const blankStudyScreener = (): StudyScreenerValue => ({ mode: null, existingId: null })

export function StudyScreener({ value, onChange }: {
  value: StudyScreenerValue
  onChange: (next: StudyScreenerValue) => void
}) {
  const pickId = useId()

  return (
    <>
      <section className="card ae-card" aria-labelledby="study-screener-h">
        <div className="ae-card-head">
          <h2 id="study-screener-h" className="ae-card-title">Screener</h2>
          <p className="ae-card-help">Choose how to screen respondents.</p>
        </div>
        <RadioGroup
          aria-labelledby="study-screener-h"
          value={value.mode ?? ''}
          onValueChange={(v) => isMode(v) && onChange({ ...value, mode: v })}
          className="rq-methods"
        >
          <RadioGroupFieldItem
            value="existing"
            label="Use an existing screener"
            description="Pick one of this project's screeners."
          />
          <RadioGroupFieldItem value="new" label="Create a new screener" description="Build one for this study." />
        </RadioGroup>

        {value.mode === 'existing' && (
          <div className="sc-pick">
            <Label htmlFor={pickId}>Project screener</Label>
            <Select value={value.existingId ?? undefined} onValueChange={(id) => onChange({ ...value, existingId: id })}>
              <SelectTrigger id={pickId}>
                <SelectValue placeholder="Select a screener" />
              </SelectTrigger>
              <SelectContent>
                {PROJECT_SCREENERS.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name} · {s.questions.length} questions
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </section>

      {value.mode === 'new' && (
        <>
          {/* Below the card, not in it: stands in for the screener builder, not designed yet */}
          <div className="builder-form-placeholder">The screener builder will go here</div>
          {/* A note on what the builder must allow, not designed yet either */}
          <div className="builder-form-placeholder">
            Users can save this screener to the project, so other studies can reuse it.
          </div>
        </>
      )}
    </>
  )
}
