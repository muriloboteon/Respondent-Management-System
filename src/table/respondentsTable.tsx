import {
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  metaHelper,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  type ColumnDef,
  type Row,
  type SortFn,
} from '@tanstack/react-table'
import { useContext, useEffect, useRef } from 'react'
import { Checkbox } from '../components/Checkbox'
import { BulkCells, EditableOptions, EditableText, useInlineEdit, type TextRule } from '../components/EditableCell'
import { focusAfterEdit } from '../components/gridCells'
import { Icon, type IconName } from '../components/Icon'
import { Tag } from '../components/Tag'
import { TagList } from '../components/TagList'
import { IconButton, IconLabel } from '../components/Tooltip'
import {
  INTERVIEW_ROLES,
  INTERVIEW_SESSIONS,
  SEGMENTS,
  SORT_ORDER,
  canEditContact,
  initialsFor,
  interviewSessions,
  limitPII,
  priorInterviewDate,
  selfCaptures,
  signedConsentForms,
  SCREENER_NAMES,
  screenerNames,
  sourceLabel,
  type Respondent,
  type SegmentDef,
} from '@data/respondents'
import { allTimezones, timezoneDescription, timezoneInfo, timezoneSearchText } from '@data/timezones'
import type { DetailTab } from '../components/DetailPanel'
import { FEATURES } from '../features'
import { matchesFilters, type Filters } from '../filters/filters'
import { QUALIFICATIONS, qualification, type Qualification } from './qualification'
import { segmentColumnId, type Draft } from '../import/spreadsheetPaste'
import { CUSTOM_VALUE_MAX, type CustomColumnDef } from './customColumns'

export interface RespondentColumnMeta {
  /** `custom`: a column people added themselves (see customColumns). */
  kind: 'int' | 'std' | 'core' | 'seg' | 'custom'
  /** The header shows this icon, with the column name in a tooltip. */
  icon?: IconName
  /** Personal data: the header shows a "PII" marker. */
  pii?: boolean
}

/** The open menu: a row's actions or a column's options. */
export type MenuState = { type: 'row' | 'col'; id: string } | null

/** What a respondent's row can open in a dialog: the self captures list, or the tech check. */
export type RecordingKind = 'self' | 'tech'

/** Pinned columns may take up to this share of the table's visible width. */
export const PINNED_WIDTH_SHARE = 0.5

/** A filtered column's mark in its header. */
export interface ColumnFilterMark {
  /** The filter read out, as in its chip: "Role is not Backup". */
  text: string
  /** The popover version's popover is open under the mark; undefined in the drawer version. */
  open?: boolean
  /** Opens the filters on this column. */
  onEdit: () => void
}

export interface RespondentTableMeta {
  /** The user can only view the table: no cell edits, no entry row (the "View only" prototype state). */
  readOnly: boolean
  /** The row menu has something to offer: false leaves out its ⋮ button. */
  hasRowMenu: boolean
  selectedId: string | null
  menu: MenuState
  /** "Rename" was picked in this row's menu: its name turns into a text field. */
  renamingId: string | null
  /** The name field opened, so the rename request is done. */
  onRenameStarted: () => void
  /** Opens a respondent's details; absent in a release without the details drawer, where the name is plain text. */
  onOpen?: (id: string, tab?: DetailTab) => void
  onToggleMenu: (menu: NonNullable<MenuState>) => void
  /** The filter applied to a column, for the mark in its header; undefined when it has none. */
  columnFilter: (columnId: string) => ColumnFilterMark | undefined
  /** Saves an inline cell edit. */
  onUpdate: (id: string, patch: Partial<Respondent>) => void
  /** Opens a respondent's self captures list or tech check dialog. */
  onPlay: (id: string, kind: RecordingKind) => void
  /** Another respondent (not `exceptId`) already has this email, compared ignoring case and spaces. */
  emailTaken: (email: string, exceptId?: string) => boolean
  /** The order the rows keep since the first edit (see heldOrder.ts); null when they follow the sort. */
  heldOrder?: readonly string[] | null
  /** Respondents added since the sort last changed: they stay at the end, above the entry row. */
  trailingIds: readonly string[]
  /** Adds a respondent typed in the entry row; returns its row id. */
  onAddRespondent: (draft: Draft) => string
  /** Rows pasted in the entry row; `columnIds` are the shown columns from the pasted cell on. */
  onPasteRows: (text: string, columnIds: string[]) => void
}

/** Puts the respondents added since the last sort at the end, in the order they were added. */
export function withTrailing<T extends { id: string }>(rows: T[], trailing: readonly string[]): T[] {
  if (!trailing.length) return rows
  const last = new Set(trailing)
  const byId = new Map(rows.map((r) => [r.id, r]))
  return [...rows.filter((r) => !last.has(r.id)), ...trailing.flatMap((id) => byId.get(id) ?? [])]
}

export const features = tableFeatures({
  columnVisibilityFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnResizingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowSelectionFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  columnMeta: metaHelper<RespondentColumnMeta>(),
  tableMeta: metaHelper<RespondentTableMeta>(),
})

export type RespondentRow = Row<typeof features, Respondent>

/* ---------- Sorting: ascending comparators, Table reverses for desc ---------- */

// Missing values sort after every value.
function compareDefined(a: unknown, b: unknown, compare: (x: never, y: never) => number) {
  if (a === undefined || b === undefined) return a === b ? 0 : a === undefined ? 1 : -1
  return compare(a as never, b as never)
}
const byStatusRank: SortFn<typeof features, Respondent> = (a, b, id) =>
  compareDefined(a.getValue(id), b.getValue(id), (x: string, y: string) => (SORT_ORDER[x] ?? 9) - (SORT_ORDER[y] ?? 9))
const byText: SortFn<typeof features, Respondent> = (a, b, id) =>
  compareDefined(a.getValue(id), b.getValue(id), (x: string, y: string) => x.toLowerCase().localeCompare(y.toLowerCase()))
// West to east, then by name; unknown timezones last.
const byUtcOffset: SortFn<typeof features, Respondent> = (a, b, id) =>
  compareDefined(a.getValue(id), b.getValue(id), (x: string, y: string) => {
    const tx = timezoneInfo(x)
    const ty = timezoneInfo(y)
    return tx.offset - ty.offset || tx.id.localeCompare(ty.id)
  })
/** The number in a respondent's ID ("R-1001" → "1001"), as the ID column shows it. */
export const respondentNumber = (r: Respondent) => r.pid.replace(/\D/g, '')

/** IDs compare as numbers, so 999 comes before 1000. */
const byId: SortFn<typeof features, Respondent> = (a, b, id) =>
  compareDefined(a.getValue(id), b.getValue(id), (x: string, y: string) => x.localeCompare(y, undefined, { numeric: true }))
const byFavorite: SortFn<typeof features, Respondent> = (a, b, id) =>
  compareDefined(a.getValue(id), b.getValue(id), (x: boolean, y: boolean) => Number(y) - Number(x))
/**
 * Email and phone sort by the stored value, not what the cell shows: respondents without contact
 * details come last, and hidden PII doesn't sort at all (its order would give the values away).
 * Phones compare by their digits, so "+1 555 0101" and "+15550101" sit together.
 */
const contactValue = (row: RespondentRow, field: 'email' | 'phone') =>
  row.original.src === 'rio' || limitPII ? undefined : row.original[field]
const byEmail: SortFn<typeof features, Respondent> = (a, b) =>
  compareDefined(contactValue(a, 'email'), contactValue(b, 'email'), (x: string, y: string) =>
    x.toLowerCase().localeCompare(y.toLowerCase()),
  )
const byPhone: SortFn<typeof features, Respondent> = (a, b) =>
  compareDefined(contactValue(a, 'phone'), contactValue(b, 'phone'), (x: string, y: string) =>
    x.replace(/\D/g, '').localeCompare(y.replace(/\D/g, ''), undefined, { numeric: true }),
  )
/**
 * Segments sort in their options' order (age bands young to old, frequency daily to never),
 * not alphabetically. Multi-choice values compare choice by choice in that order; empty last.
 */
function bySegment(def: SegmentDef): SortFn<typeof features, Respondent> {
  const ranks = (r: Respondent) => {
    const values = r.segments[def.key] ?? []
    return values.length ? values.map((v) => def.options.indexOf(v)).sort((x, y) => x - y) : undefined
  }
  return (a, b) =>
    compareDefined(ranks(a.original), ranks(b.original), (x: number[], y: number[]) => {
      for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] - y[i]
      return x.length - y.length
    })
}

/** The page's filters, plus the ids of the edited rows that stay in view until the filters or the search change. */
export type TableFilters = Filters & { kept: ReadonlySet<string> }

/** Global filter: every structured filter plus the multi-term search. */
export function respondentFilter(row: RespondentRow, _columnId: string, filters: TableFilters) {
  return filters.kept.has(row.id) || matchesFilters(row.original, filters)
}

/* ---------- Cells ---------- */

/** Empty stays blank, as in spreadsheets and other data grids. */
function SegmentCell({ values }: { values: readonly string[] }) {
  if (!values.length) return null
  return <TagList values={values} />
}

/* Limits on the text typed into cells. A value that breaks one shows an error and isn't saved. */
export const NAME_RULE: TextRule = { label: 'Name', max: 100, required: true }
export const DUPLICATE_EMAIL = 'Another respondent already uses this email.'
/** `taken` says whether another respondent already has the address (compared ignoring case). */
export function emailRule(taken: (email: string) => boolean): TextRule {
  return {
    label: 'Email',
    // The longest address mail servers accept
    max: 254,
    check: (v) =>
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Enter an email like name@example.com.' : taken(v) ? DUPLICATE_EMAIL : null,
  }
}
export const PHONE_RULE: TextRule = {
  label: 'Phone',
  max: 20,
  check: (v) => (/^[\d\s+()-]+$/.test(v) ? null : 'Use only digits, spaces, +, - and parentheses.'),
}

/**
 * Checkbox, name and row actions. The name is a link to the detail panel (V2), so only "Rename" in
 * the ⋮ menu edits it, in both releases: no double-click, F2 or typing. The field is the other text
 * cells' (see EditableText): it fills the cell, Enter saves and moves down, Tab sideways. The ⋮ gets
 * the focus only with Tab from the cell (see onCellKeyDown in RespondentsTable).
 * An empty or too long name shows an error and isn't saved.
 */
function RespondentCell({ row, meta }: { row: RespondentRow; meta: RespondentTableMeta }) {
  const r = row.original
  const menuOpen = meta.menu?.type === 'row' && meta.menu.id === r.id
  const display = useRef<HTMLSpanElement>(null)
  const cell = useRef<HTMLElement | null>(null)
  const { start, inputProps, hint } = useInlineEdit(
    r.name,
    (next) => next && meta.onUpdate(r.id, { name: next, initials: initialsFor(next) }),
    (how) => focusAfterEdit(cell.current, how),
    NAME_RULE,
  )
  const renameRequested = meta.renamingId === r.id
  useEffect(() => {
    if (!renameRequested) return
    cell.current = display.current?.closest<HTMLElement>('.td') ?? null
    start()
    meta.onRenameStarted()
  }, [renameRequested])
  return (
    <>
      {/* The row's number, like a spreadsheet; it turns into the checkbox on hover (see .row-select).
          With FEATURES.rowNumberColumn both are in the number column instead. */}
      {!FEATURES.rowNumberColumn && (
        <span className="row-select">
          {row.getCanSelect() && (
            <Checkbox
              tabIndex={-1}
              checked={row.getIsSelected()}
              onCheckedChange={(next) => row.toggleSelected(next)}
              aria-label={`Select ${r.name}`}
            />
          )}
          <span className="row-num" aria-hidden="true" />
        </span>
      )}
      {inputProps ? (
        <>
          <input {...inputProps} type="text" aria-label={`Name of ${r.name}`} />
          {hint}
        </>
      ) : (
        <span ref={display} className="who">
          {meta.onOpen ? (
            <button
              type="button"
              tabIndex={-1}
              className="who-name"
              data-opener={r.id}
              onClick={() => meta.onOpen?.(r.id)}
            >
              {r.name}
            </button>
          ) : (
            <span className="who-name">{r.name}</span>
          )}
        </span>
      )}
      {meta.hasRowMenu && !inputProps && (
        <button
          type="button"
          tabIndex={-1}
          className="icon-btn row-menu"
          data-menu-anchor={`row:${r.id}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={`Actions for ${r.name}`}
          // A press with the mouse selects the cell, like anywhere else in it, instead of focusing the button
          onMouseDown={(e) => {
            e.preventDefault()
            e.currentTarget.closest<HTMLElement>('.td')?.focus({ preventScroll: true })
          }}
          onClick={() => meta.onToggleMenu({ type: 'row', id: r.id })}
        >
          <Icon name="dotsVerticalBold" />
        </button>
      )}
    </>
  )
}

/** Outlined like the header icons; the filled version shows while the button is hovered or focused. */
function MediaIcon({ rest, hover }: { rest: IconName; hover: IconName }) {
  return (
    <>
      <span className="media-rest"><Icon name={rest} /></span>
      <span className="media-hover"><Icon name={hover} /></span>
    </>
  )
}

/** Self captures: an icon once the respondent has completed one; it opens their self captures list. */
function SelfCaptureCell({ r, meta }: { r: Respondent; meta: RespondentTableMeta }) {
  const captures = selfCaptures(r)
  if (!captures.length) return null
  const tip = captures.length === 1 ? `Async activity completed ${captures[0].completedOn}`.trim() : `${captures.length} async activities completed`
  return (
    <IconButton
      className="media-btn"
      tabIndex={-1}
      label={`Open async activities for ${r.name} (${tip})`}
      tip={tip}
      onClick={() => meta.onPlay(r.id, 'self')}
    >
      <MediaIcon rest="videoCamera" hover="videoCameraFill" />
    </IconButton>
  )
}

/** Tech check: a play icon once the check is recorded; it opens the tech check dialog. */
function TechCheckCell({ r, meta }: { r: Respondent; meta: RespondentTableMeta }) {
  if (r.tech !== 'Completed') return null
  return (
    <IconButton
      className="media-btn"
      tabIndex={-1}
      label={`Open tech check for ${r.name}`}
      tip="Tech check: Completed"
      onClick={() => meta.onPlay(r.id, 'tech')}
    >
      <MediaIcon rest="playCircle" hover="playCircleFill" />
    </IconButton>
  )
}

/** The sample file name on hover in V1. */
const CONSENT_FORM_FILE = 'Interview_Consent_Form_Sample_EN.pdf'

/**
 * Consent form: "Signed" once the form is signed. It opens the respondent's Consent tab, and names the
 * same forms on hover. In a release without the details drawer it is plain text, with the file name on
 * hover, as in today's product.
 */
function ConsentCell({ r, meta }: { r: Respondent; meta: RespondentTableMeta }) {
  if (r.consent !== 'Signed') return null
  if (meta.onOpen) {
    return (
      <IconButton
        className="cell-signed"
        tabIndex={-1}
        label={`Signed. Open consent forms for ${r.name}`}
        tip="Consent form"
        detail={signedConsentForms(r).map((f) => f.name).join('\n')}
        onClick={() => meta.onOpen?.(r.id, 'consent')}
      >
        <span className="cell-main">Signed</span>
      </IconButton>
    )
  }
  return (
    <IconLabel className="cell-signed" label="Consent form" detail={CONSENT_FORM_FILE}>
      <span className="cell-main">Signed</span>
    </IconLabel>
  )
}

/* ---------- Columns ---------- */

const helper = createColumnHelper<typeof features, Respondent>()

/** Segments with more values than this get a search field in the cell menu, over a scrolling list. */
export const SEGMENT_SEARCH_FROM = 8

/** One column per segment, e.g. "segAge"; values are edited in the cell. */
function segmentColumn(def: SegmentDef) {
  const id = segmentColumnId(def.key)
  return helper.accessor((r) => (r.segments[def.key] ?? []).join(', '), {
    id,
    header: def.label,
    sortFn: bySegment(def),
    size: def.size,
    meta: { kind: 'seg' },
    cell: ({ row, table }) => {
      const r = row.original
      const values = r.segments[def.key] ?? []
      return (
        <EditableOptions
          label={`${def.label} for ${r.name}`}
          anchorKey={`cell:${row.id}:${id}`}
          value={values}
          options={def.options}
          search={def.options.length > SEGMENT_SEARCH_FROM ? { label: `Search ${def.label}` } : undefined}
          multi={def.multi}
          emptyLabel={def.multi ? undefined : 'Not set'}
          onCommit={(next) => table.options.meta!.onUpdate(row.id, { segments: { ...r.segments, [def.key]: next.filter(Boolean) } })}
        >
          <SegmentCell values={values} />
        </EditableOptions>
      )
    },
  })
}

/** Hidden PII sorts nowhere, as email and phone do: its order would give the values away. */
const customValue = (r: Respondent, def: CustomColumnDef) => (def.pii && limitPII ? undefined : r.custom?.[def.id] || undefined)

/** A column people added: free text, edited in the cell; hidden while PII is limited when it holds PII. */
function customColumn(def: CustomColumnDef) {
  return helper.accessor((r) => customValue(r, def), {
    id: def.id,
    header: def.label,
    sortFn: byText,
    size: 180,
    meta: { kind: 'custom', pii: def.pii },
    cell: ({ row, table }) => {
      const r = row.original
      if (def.pii && limitPII) return <TextCell value="Hidden" muted />
      const value = r.custom?.[def.id] ?? ''
      return (
        <EditableText
          label={`${def.label} for ${r.name}`}
          rule={{ label: def.label, max: CUSTOM_VALUE_MAX }}
          value={value}
          onCommit={(v) => table.options.meta!.onUpdate(row.id, { custom: { ...r.custom, [def.id]: v } })}
        >
          <TextCell value={value} />
        </EditableText>
      )
    },
  })
}

/** The table's columns followed by the ones people added, in the order they were added. */
export type RespondentColumnDef = ColumnDef<typeof features, Respondent, any>

export function withCustomColumns(base: readonly RespondentColumnDef[], custom: readonly CustomColumnDef[]): RespondentColumnDef[] {
  return [...base, ...custom.map(customColumn)]
}

/**
 * An empty value stays blank, as in spreadsheets and other data grids. `muted`: a value that
 * can't be there, said in words ("Not shared", "Hidden"), not a blank someone could fill in.
 */
function TextCell({ value, muted = false }: { value: string; muted?: boolean }) {
  if (!value) return null
  return <span className={muted ? 'cell-dash' : 'cell-main'}>{value}</span>
}

/** Panel recruits: Respondent.io shares no contact details. Hidden: Limit Access to PII is on. */
const contactShown = (r: Respondent, field: 'email' | 'phone') =>
  r.src === 'rio' ? 'Not shared' : limitPII ? 'Hidden' : (r[field] ?? '')

/** Email and phone: edited as text where the respondent has contact details. */
function ContactCell({ r, field, shown, meta }: { r: Respondent; field: 'email' | 'phone'; shown: string; meta: RespondentTableMeta }) {
  if (!canEditContact(r)) return <TextCell value={shown} muted />
  return (
    <EditableText
      label={`${field === 'email' ? 'Email' : 'Phone'} for ${r.name}`}
      type={field === 'email' ? 'email' : 'tel'}
      rule={field === 'email' ? emailRule((v) => meta.emailTaken(v, r.id)) : PHONE_RULE}
      value={r[field] ?? ''}
      onCommit={(v) => meta.onUpdate(r.id, { [field]: v || undefined })}
    >
      <TextCell value={shown} />
    </EditableText>
  )
}

/** Screener result, changed from the cell's menu. Blank for rows added in the table until someone sets it. */
function QualificationCell({ r, meta }: { r: Respondent; meta: RespondentTableMeta }) {
  const value = qualification(r)
  return (
    <EditableOptions
      label={`Qualification for ${r.name}`}
      anchorKey={`cell:${r.id}:qualification`}
      value={value ? [value] : []}
      options={QUALIFICATIONS}
      onCommit={([next]) => next && meta.onUpdate(r.id, { qualification: next as Qualification })}
    >
      {value && <Tag variant={value === 'Qualified' ? 'ok' : 'danger'}>{value}</Tag>}
    </EditableOptions>
  )
}

/** Timezone: IANA ID with today's UTC offset; the menu searches every IANA zone. */
function TimezoneCell({ r, meta }: { r: Respondent; meta: RespondentTableMeta }) {
  const tz = r.timezone ? timezoneInfo(r.timezone) : undefined
  return (
    <EditableOptions
      label={`Timezone for ${r.name}`}
      anchorKey={`cell:${r.id}:timezone`}
      value={tz ? [tz.id] : []}
      options={allTimezones}
      describe={timezoneDescription}
      search={{ label: 'Search timezones', text: timezoneSearchText }}
      emptyLabel="Not set"
      onCommit={([id]) => meta.onUpdate(r.id, { timezone: id })}
    >
      {tz ? (
        <>
          <span className="cell-main">{tz.id}</span>
          <span className="cell-sub">{tz.offsetLabel}</span>
        </>
      ) : null}
    </EditableOptions>
  )
}

/** Role in the interview: editable on every row. */
function RoleCell({ r, meta }: { r: Respondent; meta: RespondentTableMeta }) {
  const values = r.role ? [r.role] : []
  return (
    <EditableOptions
      label={`Interview role for ${r.name}`}
      anchorKey={`cell:${r.id}:role`}
      value={values}
      options={INTERVIEW_ROLES}
      emptyLabel="Not set"
      onCommit={([v]) => meta.onUpdate(r.id, { role: v as Respondent['role'] })}
    >
      <SegmentCell values={values} />
    </EditableOptions>
  )
}

/** Screener: one or more of the project's screeners, picked in the cell like a segment that takes several values. */
function ScreenerCell({ r, meta }: { r: Respondent; meta: RespondentTableMeta }) {
  const values = screenerNames(r)
  return (
    <EditableOptions
      label={`Screener for ${r.name}`}
      anchorKey={`cell:${r.id}:screener`}
      value={values}
      options={SCREENER_NAMES}
      multi
      onCommit={(next) => meta.onUpdate(r.id, { screeners: next })}
    >
      <SegmentCell values={values} />
    </EditableOptions>
  )
}

/** Favorite: a star toggled straight from the cell, outlined until it is set. */
function FavoriteCell({ r, meta }: { r: Respondent; meta: RespondentTableMeta }) {
  const bulkFor = useContext(BulkCells)
  // View only: the star as it is, not a button.
  if (meta.readOnly) {
    return (
      <span className={r.fav ? 'fav-toggle is-on is-readonly' : 'fav-toggle is-readonly'}>
        <Icon name={r.fav ? 'star' : 'starOutline'} />
        <span className="sr-only">{r.fav ? 'Favorite' : 'Not a favorite'}</span>
      </span>
    )
  }
  return (
    <button
      type="button"
      tabIndex={-1}
      className={r.fav ? 'fav-toggle is-on' : 'fav-toggle'}
      aria-pressed={r.fav}
      aria-label={`Favorite ${r.name}`}
      onClick={(e) => {
        const bulk = bulkFor?.(e.currentTarget.closest<HTMLElement>('.td'))
        if (bulk) bulk.commit([r.fav ? 'No' : 'Yes'], [r.fav ? 'Yes' : 'No'])
        else meta.onUpdate(r.id, { fav: !r.fav })
      }}
    >
      <Icon name={r.fav ? 'star' : 'starOutline'} />
    </button>
  )
}

/**
 * Width of every icon-header column, the table's minimum column width. The header icon sits
 * 3px left of center here: centering it exactly takes 96px (see .th-icon-col).
 */
const ICON_COLUMN_SIZE = 90

export const columns = helper.columns([
  helper.accessor((r) => r.name, {
    id: 'respondent',
    header: 'Respondent',
    sortFn: byText,
    enableHiding: false,
    // Always pinned first (see DEFAULT_COLUMN_PINNING in App); never unpinned from the menu.
    enablePinning: false,
    size: 220,
    minSize: 160,
    maxSize: 560,
    meta: { kind: 'core' },
    cell: ({ row, table }) => <RespondentCell row={row} meta={table.options.meta!} />,
  }),
  // The respondent's ID in the project, given when they are added: just its number (1001…), shown, not edited.
  helper.accessor((r) => respondentNumber(r), {
    id: 'pid',
    header: 'ID',
    sortFn: byId,
    size: 100,
    meta: { kind: 'int' },
    cell: ({ getValue }) => <TextCell value={getValue()} />,
  }),
  // The screeners the respondent took: their names, as tags like segment values, picked in the cell. Blank for rows added in the table.
  helper.accessor((r) => screenerNames(r).join(', ') || undefined, {
    id: 'screener',
    header: 'Screener',
    sortFn: byText,
    size: 200,
    meta: { kind: 'std' },
    cell: ({ row, table }) => <ScreenerCell r={row.original} meta={table.options.meta!} />,
  }),
  // Screener result: a green tag for qualified respondents, red for disqualified ones.
  helper.accessor((r) => qualification(r), {
    id: 'qualification',
    header: 'Qualification',
    sortFn: byText,
    size: 150,
    meta: { kind: 'int' },
    cell: ({ row, table }) => <QualificationCell r={row.original} meta={table.options.meta!} />,
  }),
  // The interview session the respondent is assigned to, one at most. Picked in the cell, like
  // single-value segments, or from the row menu's Interviews.
  helper.accessor((r) => interviewSessions(r).map((s) => s.name).join(', ') || undefined, {
    id: 'interviews',
    header: 'Interviews',
    sortFn: byText,
    size: 220,
    meta: { kind: 'int' },
    cell: ({ row, table }) => {
      const r = row.original
      const names = interviewSessions(r).map((s) => s.name)
      return (
        <EditableOptions
          label={`Interviews for ${r.name}`}
          anchorKey={`cell:${row.id}:interviews`}
          value={names}
          options={INTERVIEW_SESSIONS.map((s) => s.name)}
          describe={(name) => {
            const session = INTERVIEW_SESSIONS.find((s) => s.name === name)
            return session ? `${session.when} · ID ${session.id}` : ''
          }}
          search={INTERVIEW_SESSIONS.length > SEGMENT_SEARCH_FROM ? { label: 'Search interviews' } : undefined}
          fitOptions
          emptyLabel="Not set"
          onCommit={([next]) =>
            table.options.meta!.onUpdate(row.id, {
              interviews: INTERVIEW_SESSIONS.filter((s) => s.name === next).map((s) => s.id),
            })
          }
        >
          <SegmentCell values={names} />
        </EditableOptions>
      )
    },
  }),
  helper.accessor((r) => r.role, {
    id: 'role',
    header: 'Role',
    sortFn: byText,
    size: 120,
    meta: { kind: 'int' },
    cell: ({ row, table }) => <RoleCell r={row.original} meta={table.options.meta!} />,
  }),
  // Status columns with icon headers, side by side after Role.
  helper.accessor((r) => r.liveDoc, {
    id: 'live',
    header: 'Async activities',
    sortFn: byStatusRank,
    size: ICON_COLUMN_SIZE,
    meta: { kind: 'int', icon: 'videoCamera' },
    cell: ({ row, table }) => <SelfCaptureCell r={row.original} meta={table.options.meta!} />,
  }),
  helper.accessor((r) => r.tech, {
    id: 'tech',
    header: 'Tech check',
    sortFn: byStatusRank,
    size: ICON_COLUMN_SIZE,
    meta: { kind: 'int', icon: 'monitorCheck' },
    cell: ({ row, table }) => <TechCheckCell r={row.original} meta={table.options.meta!} />,
  }),
  helper.accessor((r) => r.consent, {
    id: 'consent',
    header: 'Consent form',
    sortFn: byStatusRank,
    size: ICON_COLUMN_SIZE,
    meta: { kind: 'int', icon: 'formCheck' },
    cell: ({ row, table }) => <ConsentCell r={row.original} meta={table.options.meta!} />,
  }),
  // Pre-work: header only for now. Its statuses (and so sorting and filters) aren't defined yet.
  helper.display({
    id: 'prework',
    header: 'Pre-work',
    size: 120,
    meta: { kind: 'int' },
    cell: () => null,
  }),
  helper.accessor((r) => r.prior, {
    id: 'prior',
    header: 'Repeat Respondent',
    sortFn: byStatusRank,
    size: ICON_COLUMN_SIZE,
    meta: { kind: 'int', icon: 'repeat' },
    // An icon on repeat respondents only; the others stay empty. Hovering says when they were interviewed before.
    cell: ({ row, getValue }) => {
      if (getValue() !== 'Yes') return null
      const date = priorInterviewDate(row.original)
      return (
        <IconLabel
          className="cell-icon"
          label="Repeat Respondent"
          detail={date ? `This email matches a person we interviewed on ${date}.` : 'This person has taken part in an earlier study.'}
        >
          <Icon name="repeat" />
        </IconLabel>
      )
    },
  }),
  helper.accessor((r) => r.fav, {
    id: 'fav',
    header: 'Favorite',
    sortFn: byFavorite,
    size: ICON_COLUMN_SIZE,
    meta: { kind: 'int', icon: 'starOutline' },
    cell: ({ row, table }) => <FavoriteCell r={row.original} meta={table.options.meta!} />,
  }),
  helper.accessor((r) => contactShown(r, 'email'), {
    id: 'email',
    header: 'Email',
    sortFn: byEmail,
    size: 240,
    meta: { kind: 'std', pii: true },
    cell: ({ row, table, getValue }) => <ContactCell r={row.original} field="email" shown={getValue()} meta={table.options.meta!} />,
  }),
  helper.accessor((r) => contactShown(r, 'phone'), {
    id: 'phone',
    header: 'Phone',
    sortFn: byPhone,
    size: 180,
    meta: { kind: 'std', pii: true },
    cell: ({ row, table, getValue }) => <ContactCell r={row.original} field="phone" shown={getValue()} meta={table.options.meta!} />,
  }),
  helper.accessor((r) => r.timezone, {
    id: 'timezone',
    header: 'Timezone',
    sortFn: byUtcOffset,
    size: 240,
    meta: { kind: 'std' },
    cell: ({ row, table }) => <TimezoneCell r={row.original} meta={table.options.meta!} />,
  }),
  helper.accessor((r) => sourceLabel(r), {
    id: 'source',
    header: 'Source',
    sortFn: byText,
    size: 180,
    meta: { kind: 'std' },
    cell: ({ getValue }) => <TextCell value={getValue()} />,
  }),
  ...SEGMENTS.map(segmentColumn),
])
