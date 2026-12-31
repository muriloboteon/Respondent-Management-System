import { useState } from 'react'

/**
 * The order of the rows since the first edit, held until `key` changes (the sort, the filters or the search).
 * A new value in the sorted column would otherwise move its row away from the user, as AG Grid also avoids.
 * `hold` takes the order on screen; it only counts for the first edit, as later ones already follow it.
 */
export function useHeldOrder(key: string) {
  const [held, setHeld] = useState<{ key: string; order: readonly string[] | null }>({ key, order: null })
  if (held.key !== key) setHeld({ key, order: null })
  const hold = (order: readonly string[]) => setHeld((h) => (h.order ? h : { ...h, order }))
  return [held.order, hold] as const
}

/** The rows in the held order; rows that weren't there yet go last. */
export function inHeldOrder<T extends { id: string }>(rows: T[], order: readonly string[] | null | undefined): T[] {
  if (!order) return rows
  const place = new Map(order.map((id, i) => [id, i]))
  const at = (row: T) => place.get(row.id) ?? order.length
  return [...rows].sort((a, b) => at(a) - at(b))
}
