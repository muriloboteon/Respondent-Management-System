import { SCREENER_QUESTIONS } from '../table/screener'

/** A screener the project has, ready to reuse in a study. */
export interface ProjectScreener {
  id: string
  name: string
  questions: readonly string[]
}

/**
 * The project's screeners. Prototype: the first is the sample screener the Respondents grid shows
 * answers for; the others are made up.
 */
export const PROJECT_SCREENERS: readonly ProjectScreener[] = [
  { id: 'beer', name: 'Beer drinkers', questions: SCREENER_QUESTIONS.map((q) => q.text) },
  {
    id: 'meal-kit',
    name: 'Meal kit subscribers',
    questions: [
      'Do you currently subscribe to a meal kit service?',
      'Which meal kit services have you used in the past 12 months?',
      'How many meal kits do you receive in a typical month?',
      'Who in your household usually cooks the meal kits?',
      'Have you paused or cancelled a meal kit subscription in the past 6 months?',
      'In a sentence or two, why did you start using meal kits?',
    ],
  },
  {
    id: 'mobile',
    name: 'Mobile shoppers',
    questions: [
      'How often do you shop online using your phone?',
      'Which of these apps have you bought from in the past month?',
      'Have you abandoned a checkout on your phone in the past month?',
      'What phone do you use most?',
      'How comfortable would you be sharing your screen on a video call?',
    ],
  },
]
