import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Icon } from './Icon'

export interface CommandOption {
  id: string
  label: string
  /** Before the label: a tick box, a check. */
  start?: ReactNode
  /** After the label: a count, an arrow. */
  end?: ReactNode
  /** Chosen, in a list whose options stay chosen. */
  checked?: boolean
  /** Still pickable, but reads as empty. */
  muted?: boolean
}

export interface CommandGroup {
  id: string
  label: string
  /** Shows the label over the options. */
  heading?: boolean
  options: CommandOption[]
}

/**
 * A searchable list after shadcn's Command: a borderless search over grouped options, all driven
 * from the keyboard (arrows, Home, End, Enter). Without `search` the list itself takes the focus.
 */
export function Command({ label, groups, search, multiple = false, highlightFirst = false, onPick }: {
  label: string
  groups: CommandGroup[]
  /** The search field's placeholder; leave it out for a short list. */
  search?: string
  /** Several options can be chosen. */
  multiple?: boolean
  /** Start on the first option: when it opened from the keyboard. */
  highlightFirst?: boolean
  /** `pointer` is false for a pick from the keyboard. */
  onPick: (id: string, pointer: boolean) => void
}) {
  const uid = useId()
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = groups
    .map((g) => ({ ...g, options: g.options.filter((o) => o.label.toLowerCase().includes(q)) }))
    .filter((g) => g.options.length > 0)
  const ordered = shown.flatMap((g) => g.options)
  /** The highlighted option; -1 for none, until the pointer, a key or a search picks one. */
  const [active, setActive] = useState(highlightFirst ? 0 : -1)
  const activeOption = ordered[active]
  // By position: a value can hold spaces, which aria-activedescendant can't point to
  const optionId = (o: CommandOption) => `${uid}-${ordered.indexOf(o)}`
  const activeId = activeOption && optionId(activeOption)

  const move = (to: number) => {
    setActive(to)
    document.getElementById(optionId(ordered[to]))?.scrollIntoView({ block: 'nearest' })
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const last = ordered.length - 1
    if (last < 0) return
    if (e.key === 'ArrowDown') move(active < last ? active + 1 : 0)
    else if (e.key === 'ArrowUp') move(active > 0 ? active - 1 : last)
    else if (e.key === 'Home' && !search) move(0)
    else if (e.key === 'End' && !search) move(last)
    else if ((e.key === 'Enter' || (e.key === ' ' && !search)) && activeOption) onPick(activeOption.id, false)
    else return
    e.preventDefault()
  }

  return (
    <div className="cmd">
      {search && (
        <div className="cmd-search">
          <Icon name="search" />
          <input
            type="text"
            role="combobox"
            aria-label={label}
            aria-expanded="true"
            aria-controls={`${uid}-list`}
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            placeholder={search}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              // A search starts from its first match, so Enter picks it.
              setActive(e.target.value.trim() ? 0 : -1)
            }}
            onKeyDown={onKeyDown}
          />
        </div>
      )}
      <div
        className="cmd-list"
        id={`${uid}-list`}
        role="listbox"
        aria-label={label}
        aria-multiselectable={multiple || undefined}
        aria-activedescendant={search ? undefined : activeId}
        tabIndex={search ? -1 : 0}
        onKeyDown={search ? undefined : onKeyDown}
        // Tabbing in shows where the arrows start from
        onFocus={(e) => !search && active < 0 && e.relatedTarget && setActive(0)}
        onMouseLeave={() => setActive(q ? 0 : -1)}
      >
        {shown.map((g) => (
          <div key={g.id} className="cmd-group" role="group" aria-label={g.label}>
            {g.heading && <p className="cmd-heading" aria-hidden="true">{g.label}</p>}
            {g.options.map((o) => (
              <div
                key={o.id}
                id={optionId(o)}
                role="option"
                aria-selected={o.checked ?? o === activeOption}
                data-active={o === activeOption || undefined}
                className={o.muted ? 'cmd-item is-muted' : 'cmd-item'}
                // The focus stays in the search, or on the list
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => o !== activeOption && setActive(ordered.indexOf(o))}
                onClick={() => onPick(o.id, true)}
              >
                {o.start}
                {/* Long names wrap to two lines, then end in an ellipsis; the tooltip has all of it */}
                <span className="cmd-item-label" title={o.label}>{o.label}</span>
                {o.end}
              </div>
            ))}
          </div>
        ))}
        {!ordered.length && <p className="cmd-empty">No results found</p>}
      </div>
    </div>
  )
}
