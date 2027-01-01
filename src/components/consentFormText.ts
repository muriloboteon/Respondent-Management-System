import { canEditContact, type Respondent, type SignedConsentForm } from '@data/respondents'

/** Sample texts of the consent forms, by the form's name: for the form's page and its PDF. */
export const FORM_TEXT: Record<string, { intro: string; terms: { title: string; text: string }[]; agreed: string[] }> = {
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

/** Names the page's browser tab and the PDF: "General consent - Daniel Park". */
export const consentDocTitle = (r: Respondent, form: SignedConsentForm) => `${form.name} - ${r.name}`

/** The respondent's email as the signed form shows it, which follows the panel's rules for who can see it. */
export const consentEmail = (r: Respondent) => (canEditContact(r) ? r.email ?? 'Not set' : r.src === 'rio' ? 'Not shared' : 'Hidden')
