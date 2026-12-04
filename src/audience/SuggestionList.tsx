import { Button } from '@discuss-ds/ui'
import { Icon } from '../components/Icon'
import type { Suggestion } from './ai'
import { segmentLabel, valueLabel } from './model'

/**
 * The AI's suggested criteria, each with Add and Dismiss; nothing goes in until the user adds it.
 * Used by the audience modal ("Suggest criteria").
 */
export function SuggestionList({ title, suggestions, onAccept, onDismiss, onAcceptAll }: {
  title: string
  suggestions: Suggestion[]
  onAccept: (s: Suggestion) => void
  onDismiss: (s: Suggestion) => void
  /** Shows an "Add all" button when there is more than one. */
  onAcceptAll?: () => void
}) {
  return (
    <div className="brief-draft-block">
      <div className="suggest-head">
        <h3 className="form-label">
          <span className="brief-suggest-title">
            <Icon name="sparkle" />
            {title}
          </span>
        </h3>
        {onAcceptAll && suggestions.length > 1 && (
          <Button variant="ghost" size="sm" onClick={onAcceptAll}>
            <Icon name="plus" />
            Add all
          </Button>
        )}
      </div>
      <ul className="brief-suggestions">
        {suggestions.map((s) => (
          <li key={s.id}>
            <div className="brief-suggestion-text">
              {s.kind === 'value' ? (
                <>
                  <span className="brief-suggestion-what">{segmentLabel(s.key)}: {s.values.map((v) => valueLabel(s.key, v)).join(', ')}</span>
                  <span className="help">{s.inferred ? 'Inferred from' : 'From'} “{s.from}”</span>
                </>
              ) : (
                <>
                  <span className="brief-suggestion-what">New project segment: {s.segment.name}</span>
                  <span className="help">Your segments have nothing for “{s.segment.name.toLowerCase()}”. Created for this project only, not your organization.</span>
                </>
              )}
            </div>
            <span className="brief-suggestion-actions">
              <Button variant="ghost" size="sm" onClick={() => onDismiss(s)}>Dismiss</Button>
              <Button variant="outline" size="sm" onClick={() => onAccept(s)}>
                <Icon name="plus" />
                Add
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
