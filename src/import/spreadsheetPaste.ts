import { M, SEGMENTS, TODAY, enrichRespondent, type Respondent, type SegmentDef, type SegmentKey, type SegmentValues } from '@data/respondents'

/*
 * Pasting rows copied from Excel / Google Sheets.
 *
 * Spreadsheets put the selection on the clipboard as tab-separated text: tabs
 * between cells, line breaks between rows, and cells containing a tab, line
 * break or quote wrapped in double quotes (inner quotes doubled).
 */

export type ImportField =
  | 'name' | 'firstName' | 'lastName' | 'email' | 'phone'
  | SegmentKey

/** Fields a pasted column can fill. Status columns (sessions, consent, tech check) are produced by the product, not pasted. */
export const IMPORT_FIELDS: Array<{ key: ImportField; label: string }> = [
  { key: 'name', label: 'Name' },
  { key: 'firstName', label: 'First name' },
  { key: 'lastName', label: 'Last name' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  ...SEGMENTS.map((s) => ({ key: s.key, label: `Segment: ${s.label.toLowerCase()}` })),
]

export const MAX_PASTE_ROWS = 2000

export type Mapping = Array<ImportField | null>

export interface PastedTable {
  rows: string[][]
  hasHeader: boolean
  mapping: Mapping
}

/* ---------- Parsing ---------- */

/**
 * Splits clipboard text into a rectangular grid, dropping empty rows and, unless
 * `keepEmptyColumns` (cells pasted by position), empty columns.
 */
export function parseClipboardTable(text: string, keepEmptyColumns = false): string[][] {
  const src = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch !== '"') cell += ch
      else if (src[i + 1] === '"') { cell += '"'; i++ }
      else quoted = false
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === '\t') { row.push(cell); cell = '' }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += ch
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }

  const cleaned = rows
    .map((r) => r.map((c) => c.replace(/\s+/g, ' ').trim()))
    .filter((r) => r.some((c) => c !== ''))
  const width = Math.max(0, ...cleaned.map((r) => r.length))
  const usedColumns = Array.from({ length: width }, (_, i) => i).filter((i) => keepEmptyColumns || cleaned.some((r) => (r[i] ?? '') !== ''))
  return cleaned.map((r) => usedColumns.map((i) => r[i] ?? ''))
}

/* ---------- Column mapping ---------- */

function norm(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

// Header names people commonly use, in English and Portuguese (compared after norm()).
const HEADER_ALIASES: Record<ImportField, string[]> = {
  name: ['name', 'full name', 'respondent', 'respondent name', 'participant', 'participant name', 'nome', 'nome completo', 'respondente', 'participante'],
  firstName: ['first name', 'given name', 'first', 'primeiro nome'],
  lastName: ['last name', 'surname', 'family name', 'last', 'sobrenome', 'ultimo nome'],
  email: ['email', 'e mail', 'email address', 'e mail address', 'mail', 'endereco de email'],
  phone: ['phone', 'phone number', 'telephone', 'tel', 'mobile', 'mobile phone', 'cell', 'cell phone', 'telefone', 'celular', 'whatsapp'],
  gender: ['gender', 'sex', 'genero', 'sexo'],
  country: ['country', 'country of residence', 'pais'],
  income: ['social economic level sel income type', 'social economic level', 'sel', 'income', 'income type', 'income level', 'nivel socioeconomico', 'renda'],
  age: ['respondent age', 'age', 'age group', 'age range', 'idade', 'faixa etaria'],
  ethnicity: ['ethnicity', 'race', 'race ethnicity', 'etnia', 'raca'],
  education: ['education', 'education level', 'escolaridade'],
  environment: ['environment', 'area', 'area type', 'location type', 'urbanicity', 'tipo de area'],
  employment: ['employment', 'employment status', 'occupation', 'ocupacao', 'situacao profissional'],
  recency: ['consumption recency', 'recency', 'last consumption', 'recencia de consumo'],
  channel: ['purchase channel', 'purchase channels', 'channel', 'canal de compra'],
  household: ['household situation', 'household', 'household type', 'living situation', 'domicilio', 'composicao familiar'],
  zone: ['zone', 'region', 'zona', 'regiao'],
  reason: ['main reason for choosing their usual beverage brand when shopping in a physical store', 'brand choice reason', 'main reason', 'motivo de escolha da marca'],
}

function fieldForHeader(header: string): ImportField | null {
  const h = norm(header)
  if (!h) return null
  const fields = Object.keys(HEADER_ALIASES) as ImportField[]
  const exact = fields.find((f) => HEADER_ALIASES[f].includes(h))
  if (exact) return exact
  // Longest alias contained in the header wins, e.g. "Customer email" -> email.
  let best: { field: ImportField; length: number } | null = null
  for (const f of fields) {
    for (const alias of HEADER_ALIASES[f]) {
      if (alias.length >= 4 && ` ${h} `.includes(` ${alias} `) && (!best || alias.length > best.length)) best = { field: f, length: alias.length }
    }
  }
  return best?.field ?? null
}

/** A first row is a header when it names at least one known field and holds no data-looking values. */
export function detectHeader(firstRow: string[]): boolean {
  return firstRow.some((c) => fieldForHeader(c) !== null) && !firstRow.some((c) => c.includes('@'))
}

function mostly(values: string[], test: (v: string) => boolean) {
  const filled = values.filter(Boolean)
  return filled.length > 0 && filled.filter(test).length / filled.length >= 0.6
}

/** Maps columns by header name, then fills unmapped columns by looking at their values. */
export function guessMapping(rows: string[][], hasHeader: boolean): Mapping {
  const width = rows[0]?.length ?? 0
  const mapping: Mapping = Array(width).fill(null)
  const used = new Set<ImportField>()
  const assign = (i: number, f: ImportField | null) => {
    if (f && !used.has(f) && mapping[i] === null) { mapping[i] = f; used.add(f) }
  }

  if (hasHeader) rows[0].forEach((h, i) => assign(i, fieldForHeader(h)))

  const sample = rows.slice(hasHeader ? 1 : 0, 51)
  const columnValues = (i: number) => sample.map((r) => r[i])
  const byContent: Array<[ImportField, (v: string) => boolean]> = [
    ['email', isEmail],
    ...SEGMENTS.map((s): [ImportField, (v: string) => boolean] => [s.key, (v) => toSegment(s, v) !== null]),
    ['phone', isPhone],
  ]
  for (const [field, test] of byContent) {
    for (let i = 0; i < width; i++) if (mapping[i] === null && mostly(columnValues(i), test)) { assign(i, field); break }
  }
  if (!used.has('name') && !used.has('firstName')) {
    for (let i = 0; i < width; i++) if (mapping[i] === null && mostly(columnValues(i), (v) => /[a-z]/i.test(v))) { assign(i, 'name'); break }
  }
  return mapping
}

/** Builds the initial table state from clipboard text. */
export function readPaste(text: string): PastedTable | { error: string } {
  const rows = parseClipboardTable(text)
  if (!rows.length) return { error: 'Nothing to add. Copy the cells in your spreadsheet first, then paste.' }
  const hasHeader = detectHeader(rows[0])
  if (rows.length - (hasHeader ? 1 : 0) > MAX_PASTE_ROWS) {
    return { error: `That is more than ${MAX_PASTE_ROWS.toLocaleString('en-US')} rows. Paste up to ${MAX_PASTE_ROWS.toLocaleString('en-US')} at a time.` }
  }
  return { rows, hasHeader, mapping: guessMapping(rows, hasHeader) }
}

/* ---------- Pasting into the table's entry row ---------- */

/** The respondents table's column for a segment, e.g. "segAge". */
export function segmentColumnId(key: SegmentKey) {
  return `seg${key.charAt(0).toUpperCase()}${key.slice(1)}`
}

/** What a table column takes from a pasted cell, or null for columns the product fills (statuses, audiences…). */
export function fieldForColumn(columnId: string): ImportField | null {
  if (columnId === 'respondent') return 'name'
  if (columnId === 'email' || columnId === 'phone') return columnId
  return SEGMENTS.find((s) => segmentColumnId(s.key) === columnId)?.key ?? null
}

/** Header of the column "Copy rows with issues" adds; it is dropped when those rows are pasted back. */
export const ISSUE_HEADER = 'Issue'

/** Several cells (tabs or line breaks) rather than a single value. */
export function isMultiCell(text: string) {
  return /[\t\n]/.test(text.trim())
}

/**
 * Rows pasted in the entry row, kept by position (empty columns too), like a spreadsheet. A header
 * row is dropped, with the Issue column added by "Copy rows with issues".
 */
export function readEntryPaste(text: string): { rows: string[][] } | { error: string } {
  let rows = parseClipboardTable(text, true)
  if (rows.length && detectHeader(rows[0])) {
    const keep = rows[0].map((h) => norm(h) !== norm(ISSUE_HEADER))
    rows = rows.slice(1).map((r) => r.filter((_, i) => keep[i]))
  }
  if (!rows.length) return { error: 'Nothing to paste. Copy the cells in your spreadsheet first.' }
  if (rows.length > MAX_PASTE_ROWS) {
    return { error: `That is more than ${MAX_PASTE_ROWS.toLocaleString('en-US')} rows. Paste up to ${MAX_PASTE_ROWS.toLocaleString('en-US')} at a time.` }
  }
  return { rows }
}

/** Tab-separated text a spreadsheet pastes as cells; values with tabs, line breaks or quotes are quoted. */
export function toClipboardTable(rows: string[][]) {
  const cell = (v: string) => (/[\t\n"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  return rows.map((r) => r.map(cell).join('\t')).join('\n')
}

/** Problems with the column mapping itself; any of these blocks adding rows. */
export function mappingProblems(mapping: Mapping): string[] {
  const problems: string[] = []
  const label = (f: ImportField) => IMPORT_FIELDS.find((x) => x.key === f)!.label
  const counts = new Map<ImportField, number>()
  mapping.forEach((f) => f && counts.set(f, (counts.get(f) ?? 0) + 1))
  for (const [f, n] of counts) if (n > 1) problems.push(`${n} columns are set to ${label(f)}. Choose one.`)
  if (!counts.has('name') && !counts.has('firstName')) problems.push('Choose which column has the respondent’s name.')
  if (counts.has('name') && (counts.has('firstName') || counts.has('lastName'))) problems.push('Use either Name or First name / Last name, not both.')
  return problems
}

/* ---------- Values ---------- */

function isEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
}
function isPhone(v: string) {
  return /^\+?[\d\s().-]+$/.test(v) && v.replace(/\D/g, '').length >= 6
}
/** The segment's values named in a cell (several, comma-separated, for multi-value segments). */
function toSegment(def: SegmentDef, v: string): string[] | null {
  const parts = def.multi ? v.split(/[,;|]/).map((p) => p.trim()).filter(Boolean) : [v]
  const out = new Set<string>()
  for (const p of parts) {
    const match = def.options.find((o) => norm(o) === norm(p))
    if (!match) return null
    out.add(match)
  }
  return out.size ? def.options.filter((o) => out.has(o)) : null
}

/* ---------- Rows ---------- */

export interface Draft {
  name: string
  email?: string
  phone?: string
  segments: SegmentValues
}

export interface CheckedRow {
  errors: string[]
  /** The email is already used, by a respondent or an earlier pasted row. */
  duplicate: boolean
  draft: Draft | null
}

/** Validates each pasted row against the mapping, the existing respondents and the other pasted rows. */
export function checkRows(rows: string[][], mapping: Mapping, existing: readonly Respondent[]): CheckedRow[] {
  const takenEmails = new Map(existing.filter((r) => r.email).map((r) => [r.email!.trim().toLowerCase(), r.pid]))
  const seenInPaste = new Map<string, number>()

  return rows.map((cells, index) => {
    const value = (f: ImportField) => {
      const i = mapping.indexOf(f)
      return i === -1 ? '' : (cells[i] ?? '')
    }
    const errors: string[] = []
    let duplicate = false

    const name = (mapping.includes('name') ? value('name') : `${value('firstName')} ${value('lastName')}`).trim()
    if (!name) errors.push('Name is empty')

    const email = value('email').trim()
    if (email && !isEmail(email)) errors.push('Email doesn’t look valid')
    else if (email) {
      const key = email.toLowerCase()
      duplicate = takenEmails.has(key) || seenInPaste.has(key)
      if (takenEmails.has(key)) errors.push(`Another respondent already uses this email (${takenEmails.get(key)})`)
      else if (seenInPaste.has(key)) errors.push(`Same email as row ${seenInPaste.get(key)! + 1}`)
      else seenInPaste.set(key, index)
    }

    const phone = value('phone').trim()
    if (phone && !isPhone(phone)) errors.push('Phone doesn’t look valid')

    const segments: SegmentValues = {}
    for (const s of SEGMENTS) {
      const raw = value(s.key)
      const values = raw ? toSegment(s, raw) : []
      if (values === null) errors.push(`${s.label} isn’t one of the segment’s values`)
      else segments[s.key] = values
    }

    if (errors.length) return { errors, duplicate, draft: null }
    return {
      errors,
      duplicate,
      draft: { name, email: email || undefined, phone: phone || undefined, segments },
    }
  })
}

/** Turns valid drafts into respondents with the next free IDs. */
export function createRespondents(drafts: Draft[], existing: readonly Respondent[]): Respondent[] {
  let next = Math.max(1000, ...existing.map((r) => Number(r.pid.replace(/\D/g, '')) || 0)) + 1
  return drafts.map((d, i) => {
    const pid = `R-${next++}`
    return enrichRespondent(
      {
        id: `paste-${pid}`,
        pid,
        name: d.name,
        src: 'paste',
        email: d.email,
        phone: d.phone,
        segments: d.segments,
        ai: M('Not assigned'),
        live: M('Not assigned'),
        tech: 'Not needed',
        consent: 'Not submitted',
        addedOn: TODAY,
      },
      existing.length + i,
    )
  })
}
