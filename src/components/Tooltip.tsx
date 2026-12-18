import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import arrow from '../assets/tooltip/arrow.svg'
import { Icon, type IconName } from './Icon'

/** Hover delay before a tooltip shows. */
const SHOW_DELAY = 300

/** A tooltip with a title line (and optional icon) above its text. */
export interface TooltipTitle {
  text: string
  icon?: IconName
}

/**
 * Discuss DS "Tooltip" (Content=Simple, or with a `title` line above the text). Rendered in a
 * fixed layer on <body>, under the anchor (Arrow=Top) or above it when there is no room below
 * (Arrow=Bottom), kept inside the viewport with the arrow still pointing at the anchor's center.
 * Purely visual: it repeats text that is already on the page, so it is hidden from assistive tech.
 */
export function Tooltip({ label, title, note, anchor }: { label: string; title?: TooltipTitle; note?: string; anchor: DOMRect }) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const layer = ref.current
    if (!layer) return
    const vw = document.documentElement.clientWidth
    const vh = window.innerHeight
    const center = anchor.left + anchor.width / 2
    const left = Math.max(8, Math.min(center - layer.offsetWidth / 2, vw - layer.offsetWidth - 8))
    const below = anchor.bottom + 4 + layer.offsetHeight <= vh - 8
    layer.dataset.placement = below ? 'bottom' : 'top'
    layer.style.left = `${left}px`
    layer.style.top = `${below ? anchor.bottom + 4 : anchor.top - 4 - layer.offsetHeight}px`
    layer.style.setProperty('--arrow-x', `${center - left}px`)
  }, [anchor])

  return createPortal(
    <div ref={ref} className="tooltip" aria-hidden="true">
      <span className="tooltip-arrow">
        <img src={arrow} width={10.3923} height={6} alt="" />
      </span>
      {title ? (
        <span className="tooltip-body tooltip-rich">
          <span className="tooltip-title">
            {title.icon && <Icon name={title.icon} />}
            {title.text}
          </span>
          <span className="tooltip-text">{label}</span>
        </span>
      ) : note ? (
        // DS "Tooltip" (Content=Descriptive) styles: the label as a semibold title, a hairline, a softer note
        <span className="tooltip-body tooltip-desc">
          <span className="tooltip-desc-title">{label}</span>
          <span className="tooltip-sep" />
          <span className="tooltip-desc-text">{note}</span>
        </span>
      ) : (
        <span className="tooltip-body">{label}</span>
      )}
    </div>,
    document.body,
  )
}

/** Shows a tooltip for an element after the hover delay; `hide` cancels or removes it. */
export function useHoverTooltip() {
  const timer = useRef<number | undefined>(undefined)
  const [tip, setTip] = useState<{ label: string; title?: TooltipTitle; note?: string; anchor: DOMRect } | null>(null)

  /** `note`: a softer line under the label, which becomes the title (not with `title`). */
  const show = (el: HTMLElement, label: string, title?: TooltipTitle, note?: string) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setTip({ label, title, note, anchor: el.getBoundingClientRect() }), SHOW_DELAY)
  }
  const hide = () => {
    window.clearTimeout(timer.current)
    setTip(null)
  }

  // Scrolling, clicking (sort, resize, menus) or leaving the window hides it.
  useEffect(() => {
    if (!tip) return
    window.addEventListener('scroll', hide, true)
    window.addEventListener('pointerdown', hide, true)
    window.addEventListener('blur', hide)
    return () => {
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('pointerdown', hide, true)
      window.removeEventListener('blur', hide)
    }
  }, [tip])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return { tooltip: tip && <Tooltip label={tip.label} title={tip.title} note={tip.note} anchor={tip.anchor} />, show, hide }
}

/**
 * Text that truncates with an ellipsis and shows its full value in a tooltip on hover,
 * only while it is actually cut off. With a `hint`, the tooltip always shows: the full value
 * as its title, the hint under it.
 */
export function TruncatedText({ className, hint, children }: { className: string; hint?: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)
  const { tooltip, show, hide } = useHoverTooltip()
  useTipHide(ref, hide)

  const onEnter = () => {
    const el = ref.current
    if (!el) return
    // Cut off on one line (ellipsis) or after a few lines (line clamp); 1px of rounding isn't a cut.
    const cutOff = el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1
    const text = el.textContent ?? ''
    if (hint) show(el, text, undefined, hint)
    else if (cutOff) show(el, text)
  }

  return (
    <>
      <span ref={ref} className={className} onMouseEnter={onEnter} onMouseLeave={hide}>
        {children}
      </span>
      {tooltip}
    </>
  )
}

/** Sent to a TruncatedText or an IconLabel to hide its tooltip, e.g. on Escape in a grid's header cell. */
export const TIP_HIDE = 'tiphide'

function useTipHide(ref: RefObject<HTMLElement | null>, onHide: () => void) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.addEventListener(TIP_HIDE, onHide)
    return () => el.removeEventListener(TIP_HIDE, onHide)
  })
}

/** An icon-only button: `tip` shows in a tooltip on hover, `label` names it for screen readers. */
export function IconButton({
  className,
  label,
  tip,
  onClick,
  tabIndex,
  children,
}: {
  className: string
  label: string
  tip: string
  onClick: () => void
  /** -1 inside grid cells, where the cell is the Tab stop. */
  tabIndex?: number
  children: ReactNode
}) {
  const { tooltip, show, hide } = useHoverTooltip()
  return (
    <>
      <button
        type="button"
        tabIndex={tabIndex}
        className={className}
        aria-label={label}
        onClick={onClick}
        onMouseEnter={(e) => show(e.currentTarget, tip)}
        onMouseLeave={hide}
      >
        {children}
      </button>
      {tooltip}
    </>
  )
}

/**
 * An icon that stands in for a text label: the label is in a tooltip and for screen readers.
 * With a `detail`, the tooltip shows the label as its title (with `icon`) above the detail.
 * With a `note`, the label is the title and the note goes under it (the note is the caller's
 * to announce: it isn't read with the label).
 */
export function IconLabel({
  className,
  label,
  detail,
  icon,
  note,
  children,
}: {
  className: string
  label: string
  detail?: string
  icon?: IconName
  note?: string
  children: ReactNode
}) {
  const { tooltip, show, hide } = useHoverTooltip()
  const ref = useRef<HTMLSpanElement>(null)
  const onShow = (el: HTMLElement) => (detail ? show(el, detail, { text: label, icon }) : show(el, label, undefined, note))
  useTipHide(ref, hide)
  return (
    <>
      <span
        ref={ref}
        className={className}
        onMouseEnter={(e) => onShow(e.currentTarget)}
        onMouseLeave={hide}
      >
        {children}
        <span className="sr-only">{detail ? `${label}. ${detail}` : label}</span>
      </span>
      {tooltip}
    </>
  )
}
