import { SEGMENTS, respondents, type Respondent, type SegmentKey, type SegmentValues } from '@data/respondents'

/*
 * Project audiences, as defined in the Nov 18 call with the PM (Cristina): who the project is for,
 * set once on the project overview and used by the grid (fieldwork) and, later, the activities.
 *
 * - Project level only: never saved to the org.
 * - At most MAX_AUDIENCES per project.
 * - An audience is a name, a description and criteria: values of the project's Demographic segments.
 * - Membership follows the criteria: a respondent is in every audience whose criteria they match,
 *   so one person can be in more than one. Change a respondent's segments and membership follows.
 *
 * This is a second audience model next to the study flow's (study/audiences.ts), which keeps its
 * own recruitment targeting. The two don't share data.
 */

export const MAX_AUDIENCES = 5
export const NAME_MAX = 60
export const DESCRIPTION_MAX = 300

/** A segment the AI suggested that the project's segments don't have yet, accepted for this audience. */
export interface NewSegment {
  id: string
  /** At most 50 characters, like every segment value. */
  name: string
  /** The value this audience asks for, e.g. "Yes". */
  value: string
  /** What in the brief it came from. */
  from: string
}

export interface ProjectAudience {
  id: string
  name: string
  description: string
  origin: 'manual' | 'ai'
  /** The brief's file name, or the start of the text the AI read. */
  source?: string
  /** Values per segment. Within a segment any value counts; across segments all must match. */
  criteria: SegmentValues
  /**
   * New project segments this audience asks for. Nobody has a value for them until the screener or
   * someone in the grid sets one, so until then the audience has no one in it (see `matches`).
   * To confirm with the team: the grid doesn't show these segments as columns yet.
   */
  newSegments: NewSegment[]
}

export type AudienceDraft = Omit<ProjectAudience, 'id'>

/**
 * The segments a criterion can use, in table order: only Demographic ones for now (gender, country,
 * income, age…). Behavioral segments (consumption, purchase channel…) aren't supported yet.
 */
export const CRITERIA_SEGMENTS = SEGMENTS.filter((s) => s.type === 'Demographic')
const SUPPORTED = new Set<SegmentKey>(CRITERIA_SEGMENTS.map((s) => s.key))
export const isCriteriaSegment = (key: SegmentKey) => SUPPORTED.has(key)

export const segmentLabel = (key: SegmentKey) => SEGMENTS.find((s) => s.key === key)?.shortLabel ?? SEGMENTS.find((s) => s.key === key)?.label ?? key

/** The criteria as [segment, values] pairs, in table order, without empty ones. */
export function criteriaEntries(c: SegmentValues): [SegmentKey, string[]][] {
  return SEGMENTS.flatMap((s) => {
    const values = c[s.key] ?? []
    return values.length > 0 ? [[s.key, values] as [SegmentKey, string[]]] : []
  })
}

export const criteriaCount = (a: Pick<ProjectAudience, 'criteria' | 'newSegments'>) =>
  criteriaEntries(a.criteria).length + a.newSegments.length

/**
 * Whether a respondent is in the audience: they have at least one of the picked values in every
 * segment the criteria use. An audience with no criteria has no one in it, and neither does one
 * that asks for a new segment: nobody has a value for it yet.
 */
export function matches(r: Respondent, a: Pick<ProjectAudience, 'criteria' | 'newSegments'>): boolean {
  const entries = criteriaEntries(a.criteria)
  if (entries.length === 0 || a.newSegments.length > 0) return false
  return entries.every(([key, values]) => (r.segments[key] ?? []).some((v) => values.includes(v)))
}

/** The sample respondents in the audience (the grid's rows before anyone edits them). */
export const membersOf = (a: Pick<ProjectAudience, 'criteria' | 'newSegments'>, people: readonly Respondent[] = respondents) =>
  people.filter((r) => matches(r, a))

export const audienceLabel = (a: Pick<ProjectAudience, 'name'>) => a.name.trim() || 'Untitled audience'

export function newAudienceId(name: string, taken: readonly { id: string }[]): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'audience'
  let id = base
  for (let n = 2; taken.some((a) => a.id === id); n++) id = `${base}-${n}`
  return id
}

export const blankDraft = (): AudienceDraft => ({ name: '', description: '', origin: 'manual', criteria: {}, newSegments: [] })

/* ---------- Describing criteria in words ---------- */

const RECENCY_WORDS: Record<string, string> = {
  'P7D: Lovers': 'drank beer in the past 7 days',
  'P4W: Occasionals': 'drank beer in the past 4 weeks',
  'P3M–P12M: Drinkers': 'drank beer 3 to 12 months ago',
  'P12M+: Non-drinkers': "haven't drunk beer in over a year",
}
/** The zones in words. */
export const ZONE_NAMES: Record<string, string> = {
  AFR: 'Africa',
  APAC: 'Asia-Pacific',
  EUR: 'Europe',
  NAZ: 'North America',
  MAZ: 'Central America and the Caribbean',
  SAZ: 'South America',
}
const or = (values: string[]) => (values.length <= 1 ? values.join('') : `${values.slice(0, -1).join(', ')} or ${values[values.length - 1]}`)
const lower = (values: string[]) => values.map((v) => v.toLowerCase())

/** One criterion as a phrase that reads after "People who are…" or "who…". */
function phrase(key: SegmentKey, values: string[]): string {
  switch (key) {
    case 'gender': return or(lower(values))
    case 'country': return `from ${or(values)}`
    case 'zone': return `from ${or(values.map((z) => ZONE_NAMES[z] ?? z))}`
    case 'income': return `on ${or(lower(values))}`
    case 'age': return `aged ${or(values.map((v) => (v === 'LDA–24' ? 'legal drinking age to 24' : v)))}`
    case 'environment': return `living in ${or(lower(values))} areas`
    case 'recency': return `who ${or(values.map((v) => RECENCY_WORDS[v] ?? v))}`
    case 'channel': return `who buy at ${or(lower(values))}`
    case 'employment': return or(lower(values))
    case 'household': return `who ${or(lower(values).map((v) => v.replace(/^lives/, 'live')))}`
    default: return `${segmentLabel(key).toLowerCase()}: ${or(values)}`
  }
}

/** "People who are female, from Uruguay, on medium income." */
export function criteriaSentence(a: Pick<ProjectAudience, 'criteria' | 'newSegments'>): string {
  const parts = [...criteriaEntries(a.criteria).map(([k, v]) => phrase(k, v)), ...a.newSegments.map((s) => s.name.toLowerCase())]
  if (parts.length === 0) return ''
  return `People ${parts[0].startsWith('who') ? '' : 'who are '}${parts.join(', ')}.`.replace(/\s+/g, ' ')
}

/* ---------- Sample audiences ---------- */

/** Three of five, so both an empty slot and the limit are a couple of clicks away. They overlap on purpose. */
export const SAMPLE_AUDIENCES: ProjectAudience[] = [
  {
    id: 'latam-women-mid-income',
    name: 'Latin American women, medium income',
    description: 'Women in Central and South America on a medium income, the core buyers the brand wants to understand.',
    origin: 'ai',
    source: 'Beer brand perception brief.docx',
    criteria: { gender: ['Female'], income: ['Medium income'], zone: ['MAZ', 'SAZ'] },
    newSegments: [],
  },
  {
    id: 'suburban-25-44',
    name: 'Suburban adults, 25 to 44',
    description: 'Adults aged 25 to 44 living in the suburbs, to understand how their buying habits differ from city dwellers.',
    origin: 'manual',
    criteria: { age: ['25–34', '35–44'], environment: ['Suburban'] },
    newSegments: [],
  },
  {
    id: 'adults-55-plus',
    name: 'Adults 55 and over',
    description: 'People aged 55 and over, to hear how the brand reads to an older audience.',
    origin: 'manual',
    criteria: { age: ['55+'] },
    newSegments: [],
  },
]

export function isAudienceList(v: unknown): v is ProjectAudience[] {
  return (
    Array.isArray(v) &&
    v.every(
      (a) =>
        typeof a === 'object' && a !== null && typeof a.id === 'string' && typeof a.name === 'string' &&
        typeof a.criteria === 'object' && a.criteria !== null && Array.isArray(a.newSegments),
    )
  )
}
