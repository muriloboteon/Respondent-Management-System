import type { ColumnSizingState } from '@tanstack/react-table'

/**
 * The least a filtered column measures, so that its header fits the filter mark beside the sort arrow
 * and the ⋮ button: an icon header with all three, or a short title such as "Role".
 */
const FILTERED_MIN = { icon: 112, text: 128 }
/** The pin before a pinned column's title, and its gap. */
const PIN_ROOM = 16
/** TanStack's width for a column that sets none. */
const DEFAULT_SIZE = 150

interface ColumnDefLike {
  id?: string
  size?: number
  meta?: { icon?: unknown }
  columns?: readonly ColumnDefLike[]
}

const leaves = (defs: readonly ColumnDefLike[]): ColumnDefLike[] => defs.flatMap((c) => (c.columns ? leaves(c.columns) : [c]))

/**
 * The widths to show: the user's own, with the narrow columns wider while they are filtered. Only for
 * display: the user's widths stay as they are, so a column goes back to its own when its filter is removed.
 */
export function withFilteredWidths(
  sizing: ColumnSizingState,
  defs: readonly ColumnDefLike[],
  filtered: ReadonlySet<string>,
  pinned: readonly string[],
): ColumnSizingState {
  const wider: ColumnSizingState = {}
  for (const { id, size = DEFAULT_SIZE, meta } of leaves(defs)) {
    if (!id || !filtered.has(id)) continue
    const min = (meta?.icon ? FILTERED_MIN.icon : FILTERED_MIN.text) + (pinned.includes(id) ? PIN_ROOM : 0)
    if ((sizing[id] ?? size) < min) wider[id] = min
  }
  return Object.keys(wider).length ? { ...sizing, ...wider } : sizing
}
