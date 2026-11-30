import type { ReactNode } from 'react'
import { OverviewAudiences } from '../../audience/OverviewAudiences'

/**
 * Overview: the project's home. Only its Audiences card is designed in this prototype (it takes
 * the Personal Meeting Room card's place).
 */
export function OverviewPage({ navToggle, audience }: { navToggle: ReactNode; audience?: string }) {
  return (
    <>
      <header className="page-head">
        <div className="title-group">
          {navToggle}
          <h1 id="page-title" tabIndex={-1}>Overview</h1>
        </div>
      </header>
      <div className="overview-stack">
        <OverviewAudiences editing={audience} />
      </div>
    </>
  )
}
