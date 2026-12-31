import { RIO_SCREENER, sampleScreeners, screenerNames, type Respondent } from '@data/respondents'

/*
 * Sample screener for the project (a beer study), with each respondent's answers. As in the product,
 * each question is a custom column like any other (see customColumns): nothing says it came from a
 * screener. Answers follow the respondent's segments where a question asks the same thing (age, last
 * time they drank beer, where they buy it); the rest are drawn from a generator seeded by the
 * respondent's ID, so they're the same on every load.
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

/** The uploaded screeners' questions, with the answers to draw from. */
const UPLOADED_QUESTIONS: Record<string, Array<{ id: string; text: string; answers: string[] }>> = {
  'Craft beer fans': [
    { id: 'styles', text: 'Which craft beer style do you like best?', answers: ['IPA', 'Pale ale', 'Stout', 'Sour'] },
    { id: 'new-beers', text: 'How often do you try a beer you have never had before?', answers: ['Every week', 'Every month', 'A few times a year'] },
  ],
  'UK pub-goers': [
    { id: 'pub-visits', text: 'How often do you go to a pub?', answers: ['Every week', 'Two or three times a month', 'Once a month'] },
    { id: 'pub-company', text: 'Who do you usually go to the pub with?', answers: ['Friends', 'My partner', 'Colleagues'] },
  ],
}

const columnId = (question: string) => `custom-screener-${question}`

/** The questions of every screener as custom columns. */
export const SCREENER_COLUMNS = [...SCREENER_QUESTIONS, ...Object.values(UPLOADED_QUESTIONS).flat()].map((q) => ({ id: columnId(q.id), label: q.text, pii: false }))
/** The ones the prototype first had, all from the same screener. */
export const FIRST_SCREENER_COLUMN_IDS = SCREENER_QUESTIONS.map((q) => columnId(q.id))

/** Sample screen-outs of the Respondent.io screener: the question that ended each one and the answer given. */
const SCREEN_OUTS: Record<string, { question: string; values: string[] }> = {
  r4: { question: 'industry', values: ['Market research or advertising'] },
  r11: { question: 'research', values: ['In the past 3 months'] },
  r20: { question: 'camera', values: ['Not comfortable at all'] },
  r29: { question: 'describe', values: ['Not sure.'] },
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

/**
 * Whether the respondent passed at least one of the screeners in the sample. Nobody was screened out
 * of the uploaded ones. Screeners picked by hand don't count: they say nothing about the result.
 */
export const passedScreener = (r: Respondent) => sampleScreeners(r).some((name) => name !== RIO_SCREENER || !(r.id in SCREEN_OUTS))

/**
 * The respondent with their answers as custom column values, up to the question that screened them
 * out of a screener, if any. Several choices are one text. Rows added in the table never took the screener.
 */
export function withScreenerAnswers(r: Respondent): Respondent {
  if (r.noScreener) return r
  const values = sampleAnswers(r)
  const out = SCREEN_OUTS[r.id]
  const custom: Record<string, string> = {}
  for (const { id } of SCREENER_QUESTIONS) {
    const last = out?.question === id
    custom[columnId(id)] = (last ? out.values : values[id]).join(', ')
    if (last) break
  }
  const rand = seededRandom(`uploaded:${r.id}`)
  for (const name of screenerNames(r)) {
    for (const { id, answers } of UPLOADED_QUESTIONS[name] ?? []) custom[columnId(id)] = answers[Math.floor(rand() * answers.length)]
  }
  return { ...r, custom: { ...custom, ...r.custom } }
}
