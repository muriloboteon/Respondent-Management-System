import { SEGMENTS, type Respondent, type SegmentKey, type SegmentValues } from '@data/respondents'

/*
 * Project audiences, as defined in the Nov 18 call with the PM (Cristina): who the project is for,
 * set once on the project's Audiences page and used by the grid (fieldwork) and, later, the activities.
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
/** Sessions to run with an audience profile: the slider goes 1 to 25, the field takes any whole number from 1; 5 until someone changes it. */
export const SESSIONS_MIN = 1
export const SESSIONS_MAX = 25
export const SESSIONS_DEFAULT = 5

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
  /**
   * Values per org segment of another type (OTHER_SEGMENTS), picked in the full-page editor. Optional,
   * so profiles saved before it stay valid.
   */
  otherCriteria?: OtherValues
  /** How many sessions to run with this profile: a whole number from SESSIONS_MIN, no upper limit. Optional, so older profiles stay valid. */
  sessions?: number
}

/**
 * Org segments of a type other than Demographic or Behavioral. Prototype only: they live in the
 * full-page audience editor (its "Others" group), not in the Respondents grid, so no respondent has a
 * value for them and a profile that uses one matches no one (see `matches`).
 */
export interface OtherSegmentDef {
  key: string
  label: string
  options: readonly string[]
}
export const OTHER_SEGMENTS: readonly OtherSegmentDef[] = [
  { key: 'device', label: 'Primary device', options: ['iPhone', 'Android phone', 'Desktop or laptop', 'Tablet'] },
  { key: 'pets', label: 'Pet ownership', options: ['Dog', 'Cat', 'Other pet', 'No pets'] },
  { key: 'diet', label: 'Dietary preference', options: ['Vegetarian', 'Vegan', 'Gluten-free', 'No restriction'] },
]
export type OtherValues = Record<string, string[]>

/** The other segments in use, with their picked values, in list order. */
export function otherEntries(c: OtherValues | undefined): [OtherSegmentDef, string[]][] {
  return OTHER_SEGMENTS.flatMap((s) => {
    const values = c?.[s.key] ?? []
    return values.length > 0 ? [[s, values] as [OtherSegmentDef, string[]]] : []
  })
}

/** Adds or removes one value of an other segment, keeping the segment's option order. */
export function toggleOther(c: OtherValues | undefined, key: string, v: string): OtherValues {
  const def = OTHER_SEGMENTS.find((s) => s.key === key)
  const picked = c?.[key] ?? []
  const next = picked.includes(v) ? picked.filter((x) => x !== v) : [...picked, v]
  return { ...c, [key]: def ? def.options.filter((o) => next.includes(o)) : next }
}

export type AudienceDraft = Omit<ProjectAudience, 'id'>

/**
 * The segments a criterion can use, in table order: Demographic (gender, country, income, age…) and,
 * since Dec 4 (a product decision after the Nov 18 call), Behavioral (consumption, purchase channel…).
 */
export const CRITERIA_SEGMENTS = SEGMENTS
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

export const criteriaCount = (a: Pick<ProjectAudience, 'criteria' | 'newSegments' | 'otherCriteria'>) =>
  criteriaEntries(a.criteria).length + a.newSegments.length + otherEntries(a.otherCriteria).length

/**
 * Whether a respondent is in the audience: they have at least one of the picked values in every
 * segment the criteria use. An audience with no criteria has no one in it, and neither does one
 * that asks for a new segment or an other segment: nobody has a value for those yet.
 */
export function matches(r: Respondent, a: Pick<ProjectAudience, 'criteria' | 'newSegments' | 'otherCriteria'>): boolean {
  const entries = criteriaEntries(a.criteria)
  if (entries.length === 0 || a.newSegments.length > 0 || otherEntries(a.otherCriteria).length > 0) return false
  return entries.every(([key, values]) => (r.segments[key] ?? []).some((v) => values.includes(v)))
}

export const audienceLabel = (a: Pick<ProjectAudience, 'name'>) => a.name.trim() || 'Untitled audience profile'

export function newAudienceId(name: string, taken: readonly { id: string }[]): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'audience'
  let id = base
  for (let n = 2; taken.some((a) => a.id === id); n++) id = `${base}-${n}`
  return id
}

export const blankDraft = (): AudienceDraft => ({ name: '', description: '', origin: 'manual', criteria: {}, newSegments: [] })

/** The zones in words. */
export const ZONE_NAMES: Record<string, string> = {
  AFR: 'Africa',
  APAC: 'Asia-Pacific',
  EUR: 'Europe',
  NAZ: 'North America',
  MAZ: 'Central America and the Caribbean',
  SAZ: 'South America',
}

/** How a value reads in the picker, the chips and suggestions: zones by their name, without the code. */
export const valueLabel = (key: SegmentKey, value: string) => (key === 'zone' ? (ZONE_NAMES[value] ?? value) : value)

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
