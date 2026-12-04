import { useLayoutEffect, useRef, useState } from 'react'

/**
 * Whether a one-line element cut with an ellipsis is hiding part of its text, kept up to date as it
 * resizes. Give the ref to the element that has `overflow: hidden` and `text-overflow: ellipsis`.
 */
export function useTruncated<T extends HTMLElement>(text: string) {
  const ref = useRef<T>(null)
  const [cut, setCut] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const check = () => setCut(el.scrollWidth > el.clientWidth)
    check()
    const observer = new ResizeObserver(check)
    observer.observe(el)
    return () => observer.disconnect()
  }, [text])
  return [ref, cut] as const
}
