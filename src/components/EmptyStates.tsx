import { Button } from '@discuss-ds/ui'

/**
 * Shown in the grid when the search, the filters or a saved view leave no one: an illustration,
 * a title, what to do next and a "Clear filters" button (as Cloudscape and PatternFly). The button
 * clears both the search and the filters, so it always brings the respondents back.
 * `searchedView`: the search looked only in this open view, so it says so and offers to look in all of them instead.
 */
export function NoResultsOverlay({ onClear, searchedView }: { onClear: () => void; searchedView?: { name: string; onSearchAll: () => void } }) {
  return (
    <div className="no-results">
      <NoResultsIllustration />
      <div>
        <p className="no-results-title">No respondents found</p>
        <p className="no-results-text">{searchedView ? `You searched only in “${searchedView.name}”.` : 'Try changing your search or filters.'}</p>
      </div>
      {searchedView ? (
        <Button variant="subtle" size="sm" onClick={searchedView.onSearchAll}>Search all respondents</Button>
      ) : (
        <Button variant="subtle" size="sm" onClick={onClear}>Clear filters</Button>
      )}
    </div>
  )
}

/** Empty table rows under a magnifier, drawn with the theme's colors. */
function NoResultsIllustration() {
  return (
    <svg className="no-results-art" width="120" height="88" viewBox="0 0 120 88" fill="none" aria-hidden="true">
      {/* A table card with a header and three empty rows */}
      <rect x="8" y="6" width="88" height="68" rx="8" className="nr-card" />
      <rect x="8.5" y="6.5" width="87" height="15" rx="7.5" className="nr-head" />
      <rect x="8.5" y="14" width="87" height="8" className="nr-head" />
      <rect x="18" y="12" width="22" height="4" rx="2" className="nr-ink" />
      <rect x="48" y="12" width="16" height="4" rx="2" className="nr-ink" />
      <rect x="18" y="32" width="10" height="10" rx="5" className="nr-line" />
      <rect x="34" y="35" width="40" height="4" rx="2" className="nr-line" />
      <rect x="18" y="48" width="10" height="10" rx="5" className="nr-line" />
      <rect x="34" y="51" width="30" height="4" rx="2" className="nr-line" />
      <rect x="18" y="64" width="10" height="4" rx="2" className="nr-line" />
      <rect x="34" y="64" width="36" height="4" rx="2" className="nr-line" />
      {/* The magnifier, with an x: nothing found */}
      <circle cx="88" cy="56" r="17" className="nr-lens" />
      <circle cx="88" cy="56" r="17" className="nr-lens-ring" strokeWidth="4" />
      <path d="M100.5 68.5 111 79" className="nr-handle" strokeWidth="6" strokeLinecap="round" />
      <path d="M83 51l10 10M93 51 83 61" className="nr-x" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
