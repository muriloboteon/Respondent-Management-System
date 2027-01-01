import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { gridTabStop } from './gridCells'
import { Icon } from './Icon'

export interface ToastMessage {
  /** A new id shows the toast again, even with the same text. */
  id: number
  text: string
  action?: { label: string; onClick: () => void }
  /** Not something that was done ("Changes weren't saved"): no check in front. */
  plain?: boolean
}

/** How long a toast stays; one with an action (Undo) stays longer. Hovering or focusing it pauses the timer. */
const SHOW_MS = 4000
const SHOW_WITH_ACTION_MS = 7000

/**
 * A short confirmation at the bottom of the page. While a modal is open the page behind it is inert,
 * so the toast renders inside the topmost open modal (so an Undo
 * stays clickable) and moves back to the page when that modal closes.
 * After its action or Dismiss, the focus goes back to where it was when the toast appeared.
 */
export function Toast({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss: () => void }) {
  const [paused, setPaused] = useState(false)
  const [host, setHost] = useState<HTMLElement | null>(null)
  const region = useRef<HTMLDivElement>(null)
  /** What had the focus when the toast appeared; null when nothing had. */
  const origin = useRef<HTMLElement | null>(null)
  /** Its action or Dismiss was just pressed: a toast that follows (Undo's "restored") keeps the origin. */
  const leaving = useRef(false)

  useLayoutEffect(() => {
    if (!toast || leaving.current) return
    const active = document.activeElement as HTMLElement | null
    if (region.current?.contains(active)) return
    origin.current = active === document.body ? null : active
  }, [toast?.id])

  const leave = (e: MouseEvent) => {
    leaving.current = true
    // detail is 0 when the button was pressed with a key
    const byKey = e.detail === 0
    requestAnimationFrame(() => {
      leaving.current = false
      const active = document.activeElement
      // The action already moved the focus somewhere itself
      if (active && active !== document.body && !region.current?.contains(active)) return
      const from = origin.current
      if (from?.isConnected) return from.focus({ preventScroll: !byKey })
      // Its element is gone (or, with the mouse, nothing had the focus: leave it so)
      if (!from && !byKey) return
      const fallback = host ? host.querySelector<HTMLElement>('button:not(.toast button)') : gridTabStop()
      fallback?.focus({ preventScroll: !byKey })
    })
  }

  useLayoutEffect(() => {
    if (!toast) return
    const open = document.querySelectorAll<HTMLDialogElement>('dialog[open]')
    const top = open[open.length - 1] ?? null
    setHost(top)
    if (!top) return
    const onClose = () => setHost(null)
    top.addEventListener('close', onClose)
    return () => top.removeEventListener('close', onClose)
  }, [toast?.id])

  useEffect(() => {
    if (!toast || paused) return
    const timer = window.setTimeout(onDismiss, toast.action ? SHOW_WITH_ACTION_MS : SHOW_MS)
    return () => window.clearTimeout(timer)
  }, [toast, paused])

  // The live region stays mounted so screen readers announce each new message.
  return createPortal(
    <div ref={region} className="toast-region" role="status" aria-live="polite">
      {toast && (
        <div
          key={toast.id}
          className="toast"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          {!toast.plain && <Icon name="check" />}
          <span className="toast-text">{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              className="btn-link toast-action"
              onClick={(e) => {
                // Closed first, so a toast the action shows takes its place.
                onDismiss()
                toast.action!.onClick()
                setPaused(false)
                leave(e)
              }}
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            className="icon-btn toast-close"
            aria-label="Dismiss"
            onClick={(e) => {
              setPaused(false)
              onDismiss()
              leave(e)
            }}
          >
            <Icon name="x" small />
          </button>
        </div>
      )}
    </div>,
    host ?? document.body,
  )
}
