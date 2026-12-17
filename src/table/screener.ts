import type { Respondent } from '@data/respondents'

/*
 * Sample screener for the project (a beer study), with each respondent's answers. Kept in this
 * variant rather than the shared sample data. Answers follow the respondent's segments where a
 * question asks the same thing (age, last time they drank beer, where they buy it); the rest are
 * drawn from a generator seeded by the respondent's ID, so they're the same on every load.
 */

export type QuestionType = 'single' | 'multi' | 'open'

export interface ScreenerQuestion {
  id: string
  text: string
  type: QuestionType
}

export const SCREENER_QUESTIONS: readonly ScreenerQuestion[] = [
  { id: 'industry', text: 'Do you or anyone in your household work in any of these industries?', type: 'multi' },
  { id: 'age', text: 'How old are you?', type: 'open' },
  { id: 'recency', text: 'When did you last drink beer?', type: 'single' },
  { id: 'channel', text: 'Where do you usually buy beer? Select all that apply.', type: 'multi' },
  { id: 'brands', text: 'Which of these beer brands have you bought in the past 3 months?', type: 'multi' },
  { id: 'research', text: 'When did you last take part in a market research study?', type: 'single' },
  { id: 'camera', text: 'How comfortable would you be sharing your opinions on a video call?', type: 'single' },
  { id: 'describe', text: 'In a sentence or two, describe the last time you had a beer.', type: 'open' },
]

export interface ScreenerAnswer {
  question: ScreenerQuestion
  /** One value for single and open questions, one or more for multi. */
  values: string[]
  /** Why this answer screened the respondent out; set only on the answer that ended the screener. */
  screenedOut?: string
}

export interface ScreenerResponse {
  /** Questions the respondent answered, in order. Stops at the answer that screened them out. */
  answers: ScreenerAnswer[]
  /** Questions after the screen-out, never asked. */
  notAsked: number
  qualified: boolean
  /** ISO date the respondent finished (or was screened out of) the screener. */
  completedOn: string
}

/** Sample screen-outs: the question that ended each one, the answer given and the rule it broke. */
const SCREEN_OUTS: Record<string, { question: string; values: string[]; reason: string }> = {
  r4: { question: 'industry', values: ['Market research or advertising'], reason: 'Works in market research or advertising' },
  r11: { question: 'research', values: ['In the past 3 months'], reason: 'Took part in a study in the past 6 months' },
  r20: { question: 'camera', values: ['Not comfortable at all'], reason: 'Not comfortable on a video call' },
  r29: { question: 'describe', values: ['Not sure.'], reason: 'Answer too short to judge how well they express themselves' },
}

const RECENCY_ANSWERS = ['In the past 7 days', 'In the past 4 weeks', 'In the past 3 to 12 months']

const CHANNELS = ['Grocery', 'Convenience', 'Club store', 'Liquor store', 'Restaurant', 'Bar', 'Delivery app', 'E-commerce']

/** Youngest and oldest age for each age segment. */
const AGE_RANGES: Record<string, [number, number]> = {
  'LDA–24': [21, 24],
  '25–34': [25, 34],
  '35–44': [35, 44],
  '45–54': [45, 54],
  '55+': [55, 69],
}

const BRANDS = ['Northgate Lager', 'Copper Hill IPA', 'Blue Ridge Light', 'Harbor Pale Ale', 'Old Mill Stout', 'Store brand']

const DESCRIPTIONS = [
  'Last Friday after work: a cold lager with two colleagues at the bar next to the office. We shared a plate of fries.',
  'Sunday barbecue at my brother’s place. I brought a mixed six-pack from the supermarket and we tried a couple of new ones.',
  'Watching the football at home on Saturday. Just one can of light beer, because I had an early start the next day.',
  'At a restaurant for my partner’s birthday. I asked for something local and the waiter suggested a pale ale.',
  'On holiday last month, a beer on the beach at sunset. Nothing special, but the moment made it taste better.',
  'With dinner on Wednesday, pizza night with the kids. I usually keep a few in the fridge for that.',
  'A friend’s housewarming. Someone brought craft IPAs, which I found too bitter, so I went back to a lager.',
  'After a long hike on Saturday we stopped at a small pub in the village and ordered whatever was on tap.',
]

/** A small seeded random generator (mulberry32), so the sample answers are the same on every load. */
function seededRandom(seed: string) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function sampleAnswers(r: Respondent): Record<string, string[]> {
  const rand = seededRandom(`screener:${r.id}`)
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]
  const [minAge, maxAge] = AGE_RANGES[r.segments.age?.[0] ?? ''] ?? [25, 60]
  const brandCount = 1 + Math.floor(rand() * 3)
  const brands = new Set<string>()
  while (brands.size < brandCount) brands.add(pick(BRANDS))
  const channelCount = 1 + Math.floor(rand() * 3)
  const channels = new Set<string>()
  while (channels.size < channelCount) channels.add(pick(CHANNELS))

  return {
    industry: ['None of these'],
    age: [String(minAge + Math.floor(rand() * (maxAge - minAge + 1)))],
    recency: [pick(RECENCY_ANSWERS)],
    channel: CHANNELS.filter((c) => channels.has(c)),
    brands: BRANDS.filter((b) => brands.has(b)),
    research: [r.prior === 'Yes' ? 'More than 6 months ago' : 'Never'],
    camera: [rand() < 0.6 ? 'Very comfortable' : 'Somewhat comfortable'],
    describe: [pick(DESCRIPTIONS)],
  }
}

/** The respondent's screener answers, ending at the question that screened them out, if any. */
export function screenerResponse(r: Respondent): ScreenerResponse {
  const values = sampleAnswers(r)
  const out = SCREEN_OUTS[r.id]
  const answers: ScreenerAnswer[] = []
  for (const question of SCREENER_QUESTIONS) {
    if (out?.question === question.id) {
      answers.push({ question, values: out.values, screenedOut: out.reason })
      break
    }
    answers.push({ question, values: values[question.id] })
  }
  return { answers, notAsked: SCREENER_QUESTIONS.length - answers.length, qualified: !out, completedOn: r.addedOn }
}
