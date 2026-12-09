/** The project's Screener page. Only a placeholder for now: the screener builder isn't designed yet. */
export function ScreenersPage() {
  return (
    // Same frame as the Audience Profiles page: narrow, centred
    <div className="page-frame is-narrow">
      <header className="page-head">
        <h1 id="page-title" tabIndex={-1}>Screener</h1>
      </header>
      <p className="page-subtitle">Screeners in this project. A study can reuse any of them.</p>
      {/* Stands in for the screener builder, not designed yet */}
      <div className="builder-form-placeholder">The screener builder will go here</div>
    </div>
  )
}
