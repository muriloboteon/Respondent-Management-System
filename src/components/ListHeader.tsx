import { Button } from '@discuss-ds/ui'
import type { ReactTable } from '@tanstack/react-table'
import type { ReactNode } from 'react'
import { projectCount, type Respondent } from '@data/respondents'
import { activeConditions, applyCondition, isComplete, searchTerms, type Condition, type Filters } from '../filters/filters'
import type { features } from '../table/respondentsTable'
import type { SavedViewsApi } from '../views/useSavedViews'
import type { AiNote } from '../filters/aiFilters'
import { AiSearch, type AiFailure } from './AiSearch'
import { AiNoteChip, FilterChip } from './FilterChips'
import { FILTERS_ANCHOR, filterChipAnchor } from './FilterPopover'
import { Icon } from './Icon'
import { ViewsButton } from './SavedViews'
import { useInRelease } from '../prototype/release'
import { useRowBelow } from '../hooks/useRowBelow'

type Table = ReactTable<typeof features, Respondent>
/** Side panels the toolbar opens besides Filters (all three open in the detail panel's place). */
export type Tool = 'views' | 'columns'

const fmt = (n: number) => n.toLocaleString('en-US')

interface Props {
  table: Table
  /** Respondents in the whole project; filter results are scaled to it from the loaded sample. */
  total: number
  filters: Filters
  onFiltersChange: (patch: Partial<Filters>) => void
  /** Saved views: the open view's name for the Views button. */
  views: SavedViewsApi
  /** The Views or Columns side panel, when open. */
  tool: Tool | null
  onToggleTool: (tool: Tool) => void
  pickedCount: number
  /** Omit to hide the "Paste from Excel" button. */
  onPasteClick?: () => void
  /** Confirmation shown after adding respondents. */
  notice?: ReactNode
  /** The filters drawer (in the detail panel's place), or the popover under the Filters button, is open. */
  filtersOpen: boolean
  /** Popover version of the filters: what its popover is open under (null: closed). Omit in the drawer versions. */
  popoverAnchor?: string | null
  onToggleFilters: () => void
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

export function ListHeader({ table, total, filters, onFiltersChange, views, tool, onToggleTool, pickedCount, onPasteClick, notice, filtersOpen, popoverAnchor, onToggleFilters, onEditFilter, onAskAi, aiBusy, aiFailure, onDismissAiFailure, aiNotes, onAiNotesChange }: Props) {
  const row = useRowBelow()
  const filtersBtn = row.before
  const hasSavedViews = useInRelease('savedViews')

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

  return (
    // One band: on the left the search, the Filters button and the chips of what applies (which the AI search
    // also fills); the tools on the right (Views, Columns), each opening a panel. Chips that don't fit on that line take a row below it. Counts are in the status bar under the table.
    // While rows are picked, bulk actions float over the table. The import notice joins as an extra band.
    // The page title sits above the card.
    <div className="list-head">
      <span className="sr-only" role="status">
        {pickedCount > 0 ? `${pickedCount} selected` : hasFilters ? `${fmt(resultCount)} of ${fmt(total)} respondents match` : ''}
      </span>
      <div ref={row.band} className="head-band band-filters">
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
        {/* Right before the chips it adds, so it never moves as they come and go; they say what applies, so it has no count. */}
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
        {/* Beside the Filters button while they fit on one line, else on a row of their own below (see useRowBelow).
            Bulk actions float over the table (see BulkActions), so the chips stay while rows are picked. */}
        {chips.length > 0 || aiNotes.length > 0 ? (
          // The applied filters as chips: a chip's operator opens its menu, and its values open in the
          // drawer (in the popover version, under the chip). After them, what the AI couldn't use from the last description, as dashed note chips.
          <div ref={row.group} className="chips-row" role="group" aria-label="Applied filters">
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
            {/* Clears the chips it sits next to; the search keeps its own × */}
            <Button
              variant="ghost"
              size="sm"
              className="btn-xs clear-filters"
              aria-label="Clear filters"
              onClick={() => {
                setConditions([])
                onAiNotesChange([])
                filtersBtn.current?.focus()
              }}
            >
              Clear
            </Button>
          </div>
        ) : null}

        <div ref={row.after} className="tools">
          {/* The result count lives in the status bar under the table; the status region above announces it. */}
          {/* Views and Columns sit together and open the same way: each opens the side panel
              (in the detail panel's place) with its own content; the open one stays pressed, and
              clicking it again closes the panel. */}
          {/* Design system buttons (outline, small); the open one keeps the hover look (app.css). */}
          {hasSavedViews && <ViewsButton views={views} open={tool === 'views'} onToggle={() => onToggleTool('views')} />}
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

          {onPasteClick && (
            <button type="button" className="btn btn-sm btn-outline" onClick={onPasteClick}>
              <Icon name="clipboard" />
              Paste from Excel
            </button>
          )}
        </div>
      </div>

      {notice}
    </div>
  )
}
