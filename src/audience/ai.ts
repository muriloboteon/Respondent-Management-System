import { SEGMENTS, type SegmentKey, type SegmentValues } from '@data/respondents'
import { isCriteriaSegment, type AudienceDraft, type NewSegment } from './model'

/*
 * Stands in for the AI in the audience editor (mock, no model behind it): maps what an audience's
 * description says to the project's Demographic segments, as suggestions to accept or dismiss:
 * values it names outright, and values it only implies.
 * It doesn't suggest new segments: groups no segment covers ("coffee drinkers") are behavioral,
 * and audiences support Demographic segments only for now.
 */

export const WRITE_MS = 700

/**
 * A criterion or a new segment the AI proposes; the user accepts or dismisses each one. `inferred`
 * says whether the text only implies the values ("young") or names them ("women").
 */
export type Suggestion =
  | { id: string; kind: 'value'; key: SegmentKey; values: string[]; from: string; inferred: boolean }
  | { id: string; kind: 'new'; segment: NewSegment }

type Rule = [RegExp, SegmentKey, string[]]

const COUNTRY_ALIASES: [RegExp, string][] = [
  // Upper case only, so "talk to us" isn't the US.
  [/\b(US|USA)\b/, 'United States of America'],
  [/\bUK\b/, 'United Kingdom'],
  [/\bunited states\b|(?<!(latin|north|south|central) )\bamericans?\b/i, 'United States of America'],
  [/\b(britain|british|england)\b/i, 'United Kingdom'],
  [/\bbrazilians?\b/i, 'Brazil'],
  [/\buruguayans?\b/i, 'Uruguay'],
  [/\bmexicans?\b/i, 'Mexico'],
  [/\bcanadians?\b/i, 'Canada'],
  [/\bgermans?\b/i, 'Germany'],
  [/\bfrench\b/i, 'France'],
  [/\bitalians?\b/i, 'Italy'],
  [/\bchileans?\b/i, 'Chile'],
  [/\bargentin(e|ian)s?\b/i, 'Argentina'],
  [/\bcolombians?\b/i, 'Colombia'],
  [/\bperuvians?\b/i, 'Peru'],
  [/\bnigerians?\b/i, 'Nigeria'],
  [/\bkoreans?\b/i, 'South Korea'],
  [/\bchinese\b/i, 'China'],
  [/\bdutch\b/i, 'Netherlands'],
]

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const countryOptions = SEGMENTS.find((s) => s.key === 'country')!.options

/** What a description says outright ("women", "Brazil"). */
const LITERAL: Rule[] = [
  [/\b(women|woman|females?|ladies)\b/i, 'gender', ['Female']],
  [/\b(men|man|males?)\b/i, 'gender', ['Male']],
  [/\bnon-?binary\b/i, 'gender', ['Non-binary']],
  ...countryOptions.map((c): Rule => [new RegExp(`\\b${escape(c)}\\b`, 'i'), 'country', [c]]),
  ...COUNTRY_ALIASES.map(([re, c]): Rule => [re, 'country', [c]]),
  [/\b(latin americ(a|an|ans)|latam)\b/i, 'zone', ['MAZ', 'SAZ']],
  [/\b(central america|caribbean)\b/i, 'zone', ['MAZ']],
  [/\bsouth america(n|ns)?\b/i, 'zone', ['SAZ']],
  [/\bnorth america(n|ns)?\b/i, 'zone', ['NAZ']],
  [/\beurope(an|ans)?\b/i, 'zone', ['EUR']],
  [/\b(asia-pacific|apac)\b/i, 'zone', ['APAC']],
  [/\blow[- ]income\b/i, 'income', ['Low income']],
  [/\b(medium|middle|mid)[- ]income\b/i, 'income', ['Medium income']],
  [/\bhigh[- ]income\b/i, 'income', ['High income']],
  [/\b18\s*(-|–|to)\s*24\b/i, 'age', ['LDA–24']],
  [/\b25\s*(-|–|to)\s*34\b/i, 'age', ['25–34']],
  [/\b35\s*(-|–|to)\s*44\b/i, 'age', ['35–44']],
  [/\b45\s*(-|–|to)\s*54\b/i, 'age', ['45–54']],
  [/(\b55\+|\bover 55\b|\b55 and over\b)/i, 'age', ['55+']],
  [/\burban\b/i, 'environment', ['Urban']],
  [/\bsuburban\b/i, 'environment', ['Suburban']],
  [/\brural\b/i, 'environment', ['Rural']],
  [/\bstudents?\b/i, 'employment', ['Student']],
  [/\b(retired|retirees?)\b/i, 'employment', ['Retired']],
  [/\b(self-employed|freelancers?)\b/i, 'employment', ['Self-employed']],
  [/\bunemployed\b/i, 'employment', ['Unemployed']],
  [/\b(grocery|supermarkets?)\b/i, 'channel', ['Grocery']],
  [/\bconvenience stores?\b/i, 'channel', ['Convenience']],
  [/\bliquor stores?\b/i, 'channel', ['Liquor store']],
  [/\bdelivery apps?\b/i, 'channel', ['Delivery app']],
  [/\be-?commerce\b/i, 'channel', ['E-commerce']],
]

/** What a description only implies ("young", "parents"). */
const INFERRED: Rule[] = [
  [/\b(young|gen z|youth)\b/i, 'age', ['LDA–24']],
  [/\bmillennials?\b/i, 'age', ['25–34', '35–44']],
  [/\b(older|seniors?|elderly)\b/i, 'age', ['55+']],
  [/\b(lapsed|former|stopped|quit|used to)\b/i, 'recency', ['P12M+: Non-drinkers']],
  [/\b(weekly|heavy)\b/i, 'recency', ['P7D: Lovers']],
  [/\b(regular|loyal|frequent)\b/i, 'recency', ['P7D: Lovers', 'P4W: Occasionals']],
  [/\b(occasional|light)\b/i, 'recency', ['P4W: Occasionals', 'P3M–P12M: Drinkers']],
  [/\b(parents?|families|family|moms?|dads?|mothers?|fathers?)\b/i, 'household', ['Lives with partner + kids under 18', 'Single parent']],
  [/\b(affluent|wealthy|premium)\b/i, 'income', ['High income']],
  [/\bonline\b/i, 'channel', ['E-commerce']],
  [/\b(city|cities|metropolitan)\b/i, 'environment', ['Urban']],
]

/**
 * The rules the AI uses now: only for Demographic segments, the ones audiences support. The
 * behavioral rules above (consumption, purchase channel) wait for when those are supported.
 */
const NAMED = LITERAL.filter(([, key]) => isCriteriaSegment(key))
const IMPLIED = INFERRED.filter(([, key]) => isCriteriaSegment(key))

function add(into: SegmentValues, key: SegmentKey, values: string[]) {
  into[key] = [...new Set([...(into[key] ?? []), ...values])]
}

/**
 * Criteria for one audience from its description (and name), as suggestions: what the text names
 * outright and what it only implies, in Demographic segments. Leaves out what the audience has.
 */
export function suggestCriteria(a: Pick<AudienceDraft, 'name' | 'description' | 'criteria'>): Suggestion[] {
  const text = `${a.name}. ${a.description}`
  const out: Suggestion[] = []
  const has = (key: SegmentKey, values: string[]) => values.every((v) => a.criteria[key]?.includes(v))
  const named = new Set<SegmentKey>()

  for (const [re, key, values] of NAMED) {
    const hit = text.match(re)
    if (!hit) continue
    named.add(key)
    if (has(key, values)) continue
    // Two words for the same segment ("Brazil or Uruguay") make one suggestion with both values.
    const same = out.find((s): s is Extract<Suggestion, { kind: 'value' }> => s.kind === 'value' && s.key === key && !s.inferred)
    if (same) {
      same.values = [...new Set([...same.values, ...values])]
      same.from = `${same.from}”, “${hit[0]}`
    } else {
      out.push({ id: `named:${key}`, kind: 'value', key, values, from: hit[0], inferred: false })
    }
  }
  for (const [re, key, values] of IMPLIED) {
    const hit = text.match(re)
    if (!hit) continue
    if (named.has(key) || a.criteria[key]?.length || has(key, values)) continue
    if (out.some((s) => s.kind === 'value' && s.key === key)) continue
    out.push({ id: `inferred:${key}`, kind: 'value', key, values, from: hit[0], inferred: true })
  }
  return out
}

/** The audience with a suggestion taken in. */
export function accept(a: AudienceDraft, s: Suggestion): AudienceDraft {
  if (s.kind === 'new') return { ...a, newSegments: [...a.newSegments.filter((x) => x.id !== s.segment.id), s.segment] }
  const criteria = { ...a.criteria }
  add(criteria, s.key, s.values)
  return { ...a, criteria }
}
