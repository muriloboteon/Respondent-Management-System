/**
 * Shown in the grid when the search, the filters or a saved view leave no one: an illustration
 * and one line of text, as the "no matching rows" overlay of AG Grid and the "no results" overlay
 * of MUI X (whose docs add an illustration the same way). Clearing is done from the search field
 * and filter chips above the table.
 */
export function NoResultsOverlay() {
  return (
    <div className="no-results">
      <NoResultsIllustration />
      <p className="no-results-text">No respondents found</p>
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
