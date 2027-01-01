import { useEffect } from 'react'
import { Button, Card } from '@discuss-ds/ui'
import { canEditContact, signedConsentForms, respondents } from '@data/respondents'
import { useStoredState } from '../hooks/useStoredState'
import { PROJECTS, isProject } from './AppHeader'
import { Icon } from './Icon'

/** Sample texts, by the form's name. */
const FORM_TEXT: Record<string, { intro: string; terms: { title: string; text: string }[]; agreed: string[] }> = {
  'General consent': {
    intro: 'This form explains what taking part in this research involves and how your information is used.',
    terms: [
      { title: 'Taking part', text: 'You may be invited to interviews and to activities you complete in your own time. Taking part is voluntary, and you can stop at any moment without giving a reason.' },
      { title: 'What we collect', text: 'We keep your contact details, your answers and anything you choose to share during the research.' },
      { title: 'How we use it', text: 'Only the research team and the company running this project see your information. It is used to improve products and services, never to sell you something.' },
      { title: 'Your choices', text: 'You can ask to see, correct or delete your information at any time.' },
    ],
    agreed: ['I have read and understood this form.', 'I agree to take part in this research.'],
  },
  'Recording consent': {
    intro: 'This form covers the recording of your interview.',
    terms: [
      { title: 'What is recorded', text: 'The interview is recorded in video and audio. If you share your screen, the recording includes it.' },
      { title: 'Who can watch it', text: 'The research team and the company running this project can watch the recording and read its transcript.' },
      { title: 'During the interview', text: 'You can ask for the recording to be paused or stopped at any time.' },
    ],
    agreed: ['I have read and understood this form.', 'I agree to my interview being recorded.'],
  },
  'Video use consent': {
    intro: 'This form covers the videos and photos you send in this activity.',
    terms: [
      { title: 'What it covers', text: 'The videos, photos and comments you upload while you complete the activity.' },
      { title: 'How we use them', text: 'Short clips can be shown in reports to the company running this project. They are not published or used in advertising.' },
      { title: 'Other people', text: 'Please make sure that anyone else who appears in your videos agrees to it.' },
    ],
    agreed: ['I have read and understood this form.', 'I agree to the use of my videos as described above.'],
  },
}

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
  const title = r && form ? `${form.name} - ${r.name}` : 'Consent form not found'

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
          <div><dt>Email</dt><dd>{canEditContact(r) ? r.email ?? 'Not set' : r.src === 'rio' ? 'Not shared' : 'Hidden'}</dd></div>
          {form.interview && <div><dt>Interview</dt><dd>{form.interview}</dd></div>}
          <div><dt>Signed on</dt><dd>{form.signedOn}</dd></div>
        </dl>
      </Card>
    </main>
  )
}
