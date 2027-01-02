import { Button } from '@discuss-ds/ui'
import type { SavedViewsApi } from '../views/useSavedViews'
import type { ReactTable } from '@tanstack/react-table'
import type { ReactNode } from 'react'
import { projectCount, type Respondent } from '@data/respondents'
import { activeConditions, applyCondition, isComplete, searchTerms, type Condition, type Filters } from '../filters/filters'
import type { features } from '../table/respondentsTable'
import type { AiNote } from '../filters/aiFilters'
import { AiSearch, type AiFailure } from './AiSearch'
import { AiNoteChip, FilterChip } from './FilterChips'
import { ADD_FILTER_ANCHOR, FILTERS_ANCHOR, filterChipAnchor } from './FilterPopover'
import { Icon } from './Icon'
import { ViewsButton } from './SavedViews'
import { PostHogViews, useClickUpViews, useTwentyViews } from './ViewVersions'
import { useInRelease } from '../prototype/release'
import { useViewsVersion } from '../prototype/viewsVersion'
import { useRowBelow } from '../hooks/useRowBelow'

type Table = ReactTable<typeof features, Respondent>
/** Side panels the toolbar opens besides Filters (both open in the detail panel's place). */
export type Tool = 'columns'

const fmt = (n: number) => n.toLocaleString('en-US')

interface Props {
  table: Table
  /** Respondents in the whole project; filter results are scaled to it from the loaded sample. */
  total: number
  filters: Filters
  onFiltersChange: (patch: Partial<Filters>) => void
  views: SavedViewsApi
  /** The user can save, change and delete views, not only open them. */
  canManageViews: boolean
  /** The Columns side panel, when open. */
  tool: Tool | null
  onToggleTool: (tool: Tool) => void
  pickedCount: number
  /** How many of them the filters or the search leave out of the table. */
  hiddenPicked: number
  /** Omit to hide the "Paste from Excel" button. */
  onPasteClick?: () => void
  /** Confirmation shown after adding respondents. */
  notice?: ReactNode
  /** The filters drawer (in the detail panel's place), or the popover under the Filters button, is open. */
  filtersOpen: boolean
  /** Popover version of the filters: what its popover is open under (null: closed). Omit in the drawer versions. */
  popoverAnchor?: string | null
  onToggleFilters: () => void
  /** The "Add filter" button after the chips: the filters open under it, or in the drawer. */
  onAddFilter: () => void
  /** Opens the filters on one property (a chip's text). In the popover version a second call closes them, unless `open`. */
  onEditFilter: (prop: string, open?: boolean) => void
  /** Turns a description typed in the search into filters. */
  onAskAi: (prompt: string) => void
  aiBusy: boolean
  /** The last description gave no filters (explained under the search). */
  aiFailure: AiFailure | null
  onDismissAiFailure: () => void
  /** What the AI couldn't use from the last description it applied, as note chips. */
  aiNotes: AiNote[]
  onAiNotesChange: (notes: AiNote[]) => void
}

export function ListHeader({ table, total, filters, onFiltersChange, views, canManageViews, tool, onToggleTool, pickedCount, hiddenPicked, onPasteClick, notice, filtersOpen, popoverAnchor, onToggleFilters, onAddFilter, onEditFilter, onAskAi, aiBusy, aiFailure, onDismissAiFailure, aiNotes, onAiNotesChange }: Props) {
  const row = useRowBelow()
  const hasSavedViews = useInRelease('savedViews')
  const filtersBtn = row.before

  const conditions = filters.conditions
  const terms = searchTerms(filters.query)
  const activeCount = activeConditions(conditions).length
  const hasFilters = activeCount > 0 || terms.length > 0
  const resultCount = projectCount(table.getFilteredRowModel().rows.length, table.options.data.length, total)
  const setConditions = (next: Condition[]) => onFiltersChange({ conditions: next })

  /** Popover version: the chip whose values are open. It stays, without a value, until they close. */
  const isEditing = (c: Condition) => popoverAnchor === filterChipAnchor(c.prop)
  const chips = conditions.filter((c) => isComplete(c) || isEditing(c))

  // Removing a chip unmounts it, so focus moves to the Filters button.
  const removeFilter = (c: Condition) => {
    setConditions(conditions.filter((x) => x.id !== c.id))
    if (isEditing(c)) onEditFilter(c.prop)
    filtersBtn.current?.focus()
  }

  // A new operator the values don't fit ("is before" after "in the last") asks for one right away;
  // "is not set" takes none.
  const changeOperator = (c: Condition) => {
    setConditions(applyCondition(conditions, c))
    if (!isComplete(c)) onEditFilter(c.prop, true)
    else if (c.mode === 'not_set' && isEditing(c)) onEditFilter(c.prop)
  }

  const clearFilters = () => {
    setConditions([])
    onAiNotesChange([])
  }

  /** Which take on the views is on (Prototype states); none in a release without them. */
  const viewsVersion = useViewsVersion()
  const version = hasSavedViews ? viewsVersion : null
  /** The standard toolbar: V1's, and V2's with the chosen take on the views. The other takes keep a layout of their own. */
  const standard = version === null || version === 'twenty'
  const hasChips = chips.length > 0 || aiNotes.length > 0
  /** Clears the chips; the search keeps its own ×. */
  const clearButton = (
    <Button
      variant="ghost"
      size="sm"
      className="btn-xs clear-filters"
      aria-label="Clear filters"
      onClick={() => {
        clearFilters()
        filtersBtn.current?.focus()
      }}
    >
      {standard ? 'Clear filters' : 'Clear'}
    </Button>
  )

  const clickUp = useClickUpViews({ views, canManage: canManageViews })
  const twenty = useTwentyViews({ views, canManage: canManageViews, clear: hasChips && clearButton })

  const search = (
    <AiSearch
      query={filters.query}
      onQueryChange={(query) => onFiltersChange({ query })}
      onAsk={onAskAi}
      busy={aiBusy}
      failure={aiFailure}
      onDismissFailure={onDismissAiFailure}
      onOpenFilters={() => {
        if (!filtersOpen) onToggleFilters()
      }}
    />
  )
  const filtersButton = (
    <Button
      ref={filtersBtn}
      variant="outline"
      size="sm"
      data-filters-toggle=""
      data-menu-anchor={FILTERS_ANCHOR}
      aria-expanded={filtersOpen}
      aria-haspopup={popoverAnchor === undefined ? undefined : 'dialog'}
      aria-controls={popoverAnchor === undefined ? 'filter-panel' : 'filter-popover'}
      onClick={onToggleFilters}
    >
      <Icon name="funnelSimple" />
      Filters
    </Button>
  )
  const addFilter = (
    <Button
      variant="ghost"
      size="sm"
      className="btn-xs"
      data-menu-anchor={ADD_FILTER_ANCHOR}
      aria-haspopup={popoverAnchor === undefined ? undefined : 'dialog'}
      aria-expanded={popoverAnchor === undefined ? undefined : popoverAnchor === ADD_FILTER_ANCHOR}
      onClick={onAddFilter}
    >
      <Icon name="plus" />
      Add filter
    </Button>
  )
  // The applied filters as chips: a chip's operator opens its menu, and its values open in the
  // drawer (in the popover version, under the chip). After them, what the AI couldn't use from the last description, as dashed note chips.
  const chipsRow = hasChips && (
    <div ref={standard ? undefined : row.group} className="chips-row" role="group" aria-label="Applied filters">
      {chips.map((c) => (
        <FilterChip
          key={c.id}
          condition={c}
          opens={popoverAnchor === undefined ? 'filter-panel' : 'filter-popover'}
          open={isEditing(c)}
          onOperator={changeOperator}
          onEdit={() => onEditFilter(c.prop)}
          onRemove={() => removeFilter(c)}
        />
      ))}
      {aiNotes.map((n) => (
        <AiNoteChip key={n.id} note={n} onRemove={() => onAiNotesChange(aiNotes.filter((x) => x.id !== n.id))} />
      ))}
      {standard && addFilter}
      {/* In the standard toolbar it sits at the end of the row */}
      {!standard && clearButton}
    </div>
  )
  // Opens the side panel (in the detail panel's place); it stays pressed while open, and clicking
  // it again closes the panel. A design system button (outline, small) that keeps its hover look
  // while open (app.css).
  const columnsButton = (
    <Button
      variant="outline"
      size="sm"
      data-tool="columns"
      aria-expanded={tool === 'columns'}
      aria-controls="columns-panel"
      onClick={() => onToggleTool('columns')}
    >
      <Icon name="columns" />
      Columns
    </Button>
  )
  const pasteButton = onPasteClick && (
    <button type="button" className="btn btn-sm btn-outline" onClick={onPasteClick}>
      <Icon name="clipboard" />
      Paste from Excel
    </button>
  )
  // The result count lives in the status bar under the table; this status region announces it.
  const status = (
    <span className="sr-only" role="status">
      {pickedCount > 0 ? `${pickedCount} selected${hiddenPicked ? `, ${hiddenPicked} not shown` : ''}` : hasFilters ? `${fmt(resultCount)} of ${fmt(total)} respondents match` : ''}
    </span>
  )

  // What finds people (the search and Filters) on the left, how the table is set up (the view and Columns)
  // on the right. The filters have a row of their own, so the toolbar never moves; it ends with what to do
  // with them, and only shows when there is something in it. V1 is the same, without the views' parts.
  // Counts are in the status bar under the table; while rows are picked, bulk actions float over it.
  if (standard) {
    const rowEnd = version === 'twenty' ? twenty.save : hasChips && <div className="view-save filter-row-end">{clearButton}</div>
    return (
      <div className="list-head">
        {status}
        <div ref={row.band} className="head-band band-filters toolbar-row">
          {search}
          {filtersButton}
          <div ref={row.after} className="tools">
            {version === 'twenty' && twenty.picker}
            {columnsButton}
            {pasteButton}
          </div>
        </div>
        {(hasChips || rowEnd) && (
          <div className="head-band filter-row">
            {chipsRow || <div className="chips-row">{addFilter}</div>}
            {rowEnd}
          </div>
        )}
        {notice}
      </div>
    )
  }

  return (
    // The other takes on the views, kept to compare. One band: on the left the search, the Filters button and the chips of what applies (which the AI search
    // also fills); on the right, Views, which opens a list, and Columns, which opens a panel. Chips that don't fit on that line take a row below it. Counts are in the status bar under the table.
    // ClickUp and PostHog move Views: to tabs over the band (ClickUp), or beside the search (PostHog).
    // While rows are picked, bulk actions float over the table. The import notice joins as an extra band.
    // The page title sits above the card.
    <div className="list-head">
      {status}
      {version === 'clickup' && clickUp.tabs}
      <div ref={row.band} className="head-band band-filters">
        {search}
        {version === 'posthog' && <PostHogViews views={views} canManage={canManageViews} />}
        {/* Right before the chips it adds, so it never moves as they come and go; they say what applies, so it has no count. */}
        {filtersButton}
        {/* Beside the Filters button while they fit on one line, else on a row of their own below (see useRowBelow).
            Bulk actions float over the table (see BulkActions), so the chips stay while rows are picked. */}
        {chipsRow}

        <div ref={row.after} className="tools">
          {version === 'first' && <ViewsButton views={views} canManage={canManageViews} />}
          {version === 'clickup' && clickUp.save}
          {columnsButton}
          {pasteButton}
        </div>
      </div>

      {notice}
    </div>
  )
}
