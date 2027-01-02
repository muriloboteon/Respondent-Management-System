import { INTERVIEW_ROLES, INTERVIEW_SESSIONS, SCREENER_NAMES, SEGMENTS, interviewSessions, limitPII, screenerNames, type Respondent } from '@data/respondents'
import { allTimezones, timezoneDescription, timezoneSearchText } from '@data/timezones'
import type { OptionSearch } from '../components/EditableCell'
import { segmentColumnId } from '../import/spreadsheetPaste'
import { CUSTOM_VALUE_MAX, type CustomColumnDef } from './customColumns'
import { QUALIFICATIONS, qualification, type Qualification } from './qualification'

/**
 * A column whose value can be the same on several respondents, so it can be set on many at once.
 * Name, email and phone are left out (each person has their own), and so are the columns nobody edits.
 * Values are lists, as in the cells' menus: none when blank, one, or several for `many`.
 */
export interface BulkField {
  /** The column's id. */
  id: string
  label: string
  kind: 'one' | 'many' | 'text'
  options?: readonly string[] | (() => readonly string[])
  describe?: (option: string) => string
  search?: OptionSearch
  /** False when the column always has a value (Qualification, Favorite). */
  clearable: boolean
  get: (r: Respondent) => string[]
  patch: (r: Respondent, values: string[]) => Partial<Respondent>
}

const SEARCH_FROM = 8
const one = (value: string | undefined) => (value ? [value] : [])

const STANDARD_FIELDS: BulkField[] = [
  {
    id: 'screener',
    label: 'Screener',
    kind: 'many',
    options: SCREENER_NAMES,
    clearable: true,
    get: screenerNames,
    patch: (_, values) => ({ screeners: values }),
  },
  {
    id: 'qualification',
    label: 'Qualification',
    kind: 'one',
    options: QUALIFICATIONS,
    clearable: false,
    get: (r) => one(qualification(r)),
    patch: (_, [value]) => ({ qualification: value as Qualification }),
  },
  {
    id: 'interviews',
    label: 'Interviews',
    kind: 'one',
    options: INTERVIEW_SESSIONS.map((s) => s.name),
    describe: (name) => {
      const session = INTERVIEW_SESSIONS.find((s) => s.name === name)
      return session ? `${session.when} · ID ${session.id}` : ''
    },
    clearable: true,
    get: (r) => interviewSessions(r).map((s) => s.name),
    patch: (_, [value]) => ({ interviews: INTERVIEW_SESSIONS.filter((s) => s.name === value).map((s) => s.id) }),
  },
  {
    id: 'role',
    label: 'Role',
    kind: 'one',
    options: INTERVIEW_ROLES,
    clearable: true,
    get: (r) => one(r.role),
    patch: (_, [value]) => ({ role: value as Respondent['role'] }),
  },
  {
    id: 'fav',
    label: 'Favorite',
    kind: 'one',
    options: ['Yes', 'No'],
    clearable: false,
    get: (r) => [r.fav ? 'Yes' : 'No'],
    patch: (_, [value]) => ({ fav: value === 'Yes' }),
  },
  {
    id: 'timezone',
    label: 'Timezone',
    kind: 'one',
    options: allTimezones,
    describe: timezoneDescription,
    search: { label: 'Search timezones', text: timezoneSearchText },
    clearable: true,
    get: (r) => one(r.timezone),
    patch: (_, [value]) => ({ timezone: value }),
  },
]

const SEGMENT_FIELDS: BulkField[] = SEGMENTS.map((def) => ({
  id: segmentColumnId(def.key),
  label: def.label,
  kind: def.multi ? 'many' : 'one',
  options: def.options,
  search: def.options.length > SEARCH_FROM ? { label: `Search ${def.label}` } : undefined,
  clearable: true,
  get: (r) => [...(r.segments[def.key] ?? [])],
  patch: (r, values) => ({ segments: { ...r.segments, [def.key]: values } }),
}))

/** The fields in the table's order. Custom columns whose PII is hidden are left out, as their cells are. */
export function bulkFieldsFor(custom: readonly CustomColumnDef[], hasSegments: boolean): BulkField[] {
  return [
    ...STANDARD_FIELDS,
    ...(hasSegments ? SEGMENT_FIELDS : []),
    ...custom
      .filter((c) => !(c.pii && limitPII))
      .map((c): BulkField => ({
        id: c.id,
        label: c.label,
        kind: 'text',
        clearable: true,
        get: (r) => one(r.custom?.[c.id]),
        patch: (r, [value = '']) => ({ custom: { ...r.custom, [c.id]: value } }),
      })),
  ]
}

export const fieldOptions = (field: BulkField) => (typeof field.options === 'function' ? field.options() : (field.options ?? []))

/** In the order of the field's options, without repeats. */
export const inOptionOrder = (field: BulkField, values: Iterable<string>) => {
  const wanted = new Set(values)
  return fieldOptions(field).filter((o) => wanted.has(o))
}

/** A cell as text, to copy. Several values are split with a semicolon, as options can have commas. */
export const fieldText = (values: readonly string[]) => values.join('; ')

const norm = (s: string) => s.trim().toLocaleLowerCase()

/** The values a pasted text stands for, or null when the column can't take it (it isn't one of the options). */
export function valuesFromText(field: BulkField, text: string): string[] | null {
  const value = text.trim()
  if (!value) return field.clearable ? [] : null
  if (field.kind === 'text') return value.length <= CUSTOM_VALUE_MAX ? [value.replace(/\s*\n\s*/g, ' ')] : null
  const find = (t: string) => fieldOptions(field).find((o) => norm(o) === norm(t))
  // The whole text first: an option can have a comma in it
  const whole = find(value)
  if (whole) return [whole]
  if (field.kind === 'one') return null
  const found = value.split(/[,;|]/).filter((p) => p.trim()).map(find)
  return found.every((v) => v !== undefined) ? inOptionOrder(field, found) : null
}

/** Clipboard text as cells. Unlike the import's parser it keeps blank rows, so the values stay on their rows. */
export function clipboardCells(text: string): string[][] {
  const src = text.replace(/\r\n?/g, '\n').replace(/\n$/, '')
  const rows: string[][] = [['']]
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const row = rows[rows.length - 1]
    const ch = src[i]
    if (quoted) {
      if (ch !== '"') row[row.length - 1] += ch
      else if (src[i + 1] === '"') {
        row[row.length - 1] += '"'
        i++
      } else quoted = false
    } else if (ch === '"' && row[row.length - 1] === '') quoted = true
    else if (ch === '\t') row.push('')
    else if (ch === '\n') rows.push([''])
    else row[row.length - 1] += ch
  }
  return rows
}
