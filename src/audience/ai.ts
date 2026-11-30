import { SEGMENTS, type SegmentKey, type SegmentValues } from '@data/respondents'
import { DESCRIPTION_MAX, NAME_MAX, criteriaEntries, criteriaSentence, isCriteriaSegment, type AudienceDraft, type NewSegment } from './model'

/*
 * Stands in for the AI on the project overview (mock, no model behind it):
 * - reads a brief or a description and drafts one audience per group it mentions;
 * - maps what the brief says to the project's Demographic segments: what it names outright becomes
 *   a criterion, what it only implies comes back as a suggestion to accept or dismiss;
 * - tidies an audience's description.
 * It no longer suggests new segments: the groups a brief names that no segment covers ("coffee
 * drinkers") are behavioral, and audiences support Demographic segments only for now.
 */

export const DRAFT_MS = 1400
export const WRITE_MS = 700

/**
 * A criterion or a new segment the AI proposes; the user accepts or dismisses each one. `inferred`
 * says whether the text only implies the values ("young") or names them ("women").
 */
export type Suggestion =
  | { id: string; kind: 'value'; key: SegmentKey; values: string[]; from: string; inferred: boolean }
  | { id: string; kind: 'new'; segment: NewSegment }

export interface AiDraft {
  audience: AudienceDraft
  suggestions: Suggestion[]
}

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

/** What a brief says outright: these become criteria. */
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

/** What a brief only implies: these come back as suggestions. */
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

/** Where people are, which a brief often says once for every group ("women and men in Brazil"). */
const SHARED_KEYS: SegmentKey[][] = [['country', 'zone'], ['environment']]

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

function add(into: SegmentValues, key: SegmentKey, values: string[]) {
  into[key] = [...new Set([...(into[key] ?? []), ...values])]
}

/** Splits a brief into the groups it names: one per line, sentence, or "X and Y" / "X vs Y". */
function groupsIn(text: string): string[] {
  const parts = text
    .split(/\n+|;|\.\s+|\s+(?:and|vs\.?|versus)\s+/i)
    .map((c) => c.trim().replace(/^[-*•\d.)\s]+/, '').replace(/[.,:]+$/, ''))
    .filter((c) => c.split(/\s+/).length >= 2)
  return parts.length > 0 ? parts : [text.trim()]
}

/** The group's name: its own words, without "I want to talk to", plus a place it shares with the other groups. */
function nameFor(chunk: string, sharedPlace?: string): string {
  const own = chunk
    .replace(/^(i|we)\s+(want|need|would like)\s+to\s+(talk to|hear from|interview|reach)\s+/i, '')
    .replace(/^(talk to|interview|reach)\s+/i, '')
    .replace(/^people who are\s+/i, '')
    .trim()
  return clip(cap(own) + (sharedPlace ? `, ${sharedPlace}` : ''), NAME_MAX)
}

/** Draft audiences from a brief or a description: one per group it mentions, five at most. */
export function draftFromBrief(text: string, source?: string): AiDraft[] {
  const groups = groupsIn(text).slice(0, 5)
  const found = groups.map((chunk) => {
    const criteria: SegmentValues = {}
    for (const [re, key, values] of NAMED) if (re.test(chunk)) add(criteria, key, values)
    const inferred: [SegmentKey, string[], string][] = []
    for (const [re, key, values] of IMPLIED) {
      const hit = chunk.match(re)
      if (hit && !criteria[key]) inferred.push([key, values, hit[0]])
    }
    return { chunk, criteria, inferred }
  })

  // Said by one group only, a place or setting applies to every group ("coffee and tea drinkers in
  // Brazil"). The group that says it loses it from its name, and every name ends with the country.
  let sharedCountry: string | undefined
  for (const keys of SHARED_KEYS) {
    const sayers = found.filter((f) => keys.some((k) => f.criteria[k]))
    // Only a place said at the end ("… and men in Brazil") is shared; said in an earlier group, it's that group's own.
    if (sayers.length !== 1 || found.length < 2 || sayers[0] !== found[found.length - 1]) continue
    const source = sayers[0]
    for (const f of found) if (f !== source) for (const k of keys) if (source.criteria[k]) f.criteria[k] = [...source.criteria[k]!]
    if (keys.includes('country') && source.criteria.country?.length === 1 && !source.criteria.zone) {
      sharedCountry = source.criteria.country[0]
      source.chunk = source.chunk.replace(/\s+(in|from)\s+(the\s+)?\S+(\s+\S+)?$/i, (m) => (LITERAL.some(([re, k]) => k === 'country' && re.test(m)) ? '' : m))
    }
  }

  return found.map(({ chunk, criteria, inferred }, i) => {
    const suggestions: Suggestion[] = inferred.map(([key, values, word]) => ({
      id: `${i}:${key}`,
      kind: 'value',
      key,
      values,
      from: word,
      inferred: true,
    }))

    const audience: AudienceDraft = {
      name: nameFor(chunk, sharedCountry),
      description: '',
      origin: 'ai',
      source: source ?? clip(text.trim(), 80),
      criteria,
      newSegments: [],
    }
    return { audience: { ...audience, description: writeDescription(audience, '') }, suggestions }
  })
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

/** Typos the mock fixes, so the demo visibly changes something. */
const TYPOS: [RegExp, string][] = [
  [/\bcoffe\b/gi, 'coffee'],
  [/\bpeopel\b/gi, 'people'],
  [/\bwich\b/gi, 'which'],
  [/\bther\b/gi, 'their'],
  [/\bdont\b/gi, "don't"],
  [/\bdoesnt\b/gi, "doesn't"],
  [/\bwhit\b/gi, 'with'],
]

/** Words that say why the project wants these people, the part a good audience description needs. */
const PURPOSE = /\b(to understand|to learn|to hear|to see|to compare|to find out|to test|because|so (that|we)|why|in order to)\b/i

/**
 * Rewrites what the user typed into an audience description (mock): who they are first, as people
 * ("Women in Uruguay who drink coffee every day"), in full sentences, typos fixed. It only reshapes
 * the user's own words and never adds criteria. `missingWhy` says the text doesn't say why the
 * project wants to hear from them, which the AI can't make up.
 */
export function improveDescription(text: string): { text: string; missingWhy: boolean } {
  let t = text.replace(/\s+/g, ' ').trim()
  for (const [re, fix] of TYPOS) t = t.replace(re, fix)
  // Country names capitalized ("uruguay" → "Uruguay").
  for (const c of countryOptions) t = t.replace(new RegExp(`\\b${escape(c)}\\b`, 'gi'), c)
  t = t
    .replace(/^(i|we)\s+(want|need|would like)\s+to\s+(talk to|hear from|interview|reach)\s+/i, '')
    .replace(/^(talk to|interview|reach)\s+/i, '')
    // People are "who", not "that".
    .replace(/\b(people|women|men|adults|parents|students|consumers|buyers|drinkers|shoppers|users)\s+that\b/gi, '$1 who')
    .replace(/\bthat (drink|drinks|buy|buys|use|uses|live|lives|work|works|have|has|are|is)\b/gi, 'who $1')
  // Starting with a habit or trait ("drink coffee daily", "young and urban"): say who it is about.
  if (/^(drink|buy|use|live|work|shop|have|are|young|old|older|lapsed|regular|loyal)\b/i.test(t)) t = `People who ${t.replace(/^(are)\s+/i, 'are ')}`
  const sentences = t
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => cap(s).replace(/[,;:\s]+$/, '').replace(/([^.!?])$/, '$1.'))
  const out = clip(sentences.join(' '), DESCRIPTION_MAX)
  return { text: out, missingWhy: !PURPOSE.test(out) }
}

/**
 * A description from what the user typed, tidied, and who the criteria describe. With nothing
 * typed and no criteria it falls back to the name.
 */
export function writeDescription(a: Pick<AudienceDraft, 'name' | 'criteria' | 'newSegments'>, typed: string): string {
  const own = typed.trim() ? cap(typed.trim()).replace(/[.!?]*$/, '.') : ''
  const who = criteriaEntries(a.criteria).length + a.newSegments.length > 0 ? criteriaSentence(a) : ''
  const text = [own, who].filter(Boolean).join(' ') || (a.name.trim() ? `${cap(a.name.trim())}.` : '')
  return clip(text, DESCRIPTION_MAX)
}
