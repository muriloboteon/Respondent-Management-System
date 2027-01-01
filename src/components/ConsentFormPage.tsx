import { useEffect } from 'react'
import { Button, Card } from '@discuss-ds/ui'
import { signedConsentForms, respondents } from '@data/respondents'
import { useStoredState } from '../hooks/useStoredState'
import { PROJECTS, isProject } from './AppHeader'
import { FORM_TEXT, consentDocTitle, consentEmail } from './consentFormText'
import { Icon } from './Icon'

/**
 * A signed consent form, on a page of its own: the respondent panel's Consent tab opens it in a new
 * browser tab. It reads the sample data, so a change made in the other tab doesn't show here.
 */
export function ConsentFormPage({ respondentId, formId }: { respondentId: string; formId: string }) {
  const [project] = useStoredState('respondent-hub:drawer-2:project', PROJECTS[0], isProject)
  const r = respondents.find((x) => x.id === respondentId)
  const form = r && signedConsentForms(r).find((f) => f.id === formId)
  const text = form && FORM_TEXT[form.name]
  // The browser tab's name, and the name the browser suggests for the PDF
  const title = r && form ? consentDocTitle(r, form) : 'Consent form not found'

  useEffect(() => {
    const before = document.title
    document.title = title
    return () => {
      document.title = before
    }
  }, [title])

  if (!r || !form || !text) {
    return (
      <main className="consent-page">
        <Card padding="lg">
          <h1>Consent form not found</h1>
          <p>It may not be signed yet.</p>
        </Card>
      </main>
    )
  }

  return (
    <main className="consent-page">
      <div className="consent-page-actions">
        <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
          <Icon name="download" />
          Save as PDF
        </Button>
      </div>
      <Card className="consent-doc">
        <header>
          <p className="consent-doc-project">{project}</p>
          <h1>{form.name}</h1>
        </header>
        <p>{text.intro}</p>
        <ol>
          {text.terms.map((t) => (
            <li key={t.title}>
              <h2>{t.title}</h2>
              <p>{t.text}</p>
            </li>
          ))}
        </ol>
        <ul className="consent-doc-agreed" aria-label="Agreed by the respondent">
          {text.agreed.map((a) => (
            <li key={a}>
              <Icon name="check" />
              {a}
            </li>
          ))}
        </ul>
        <dl>
          <div><dt>Name</dt><dd>{r.name}</dd></div>
          <div><dt>Email</dt><dd>{consentEmail(r)}</dd></div>
          {form.interview && <div><dt>Interview</dt><dd>{form.interview}</dd></div>}
          <div><dt>Signed on</dt><dd>{form.signedOn}</dd></div>
        </dl>
      </Card>
    </main>
  )
}
