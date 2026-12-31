import { GLOBALS_UPDATED, SET_GLOBALS } from 'storybook/internal/core-events'
import { addons } from 'storybook/preview-api'
import { detailsOf, type Details } from './details'

/**
 * The Inspect tool: with it on, the element under the mouse gets an outline and a box with its font, colors,
 * tokens and spacing. `data-inspect` on <html> says that it is on.
 *
 * A Docs page shows each example in a frame of its own. Storybook doesn't tell those frames about the
 * toolbar, so they follow the page's `data-inspect`. The box goes on the page, as a frame can be too short.
 */

interface Globals { inspect?: boolean }
declare global {
  interface Window { __STORYBOOK_PREVIEW__?: { storyStoreValue?: { userGlobals: { get(): Globals } } } }
}

const CSS = `
  :host { all: initial; }
  .box {
    position: fixed; z-index: 2147483647; box-sizing: border-box; width: 288px; padding: 12px; pointer-events: none;
    background: #fff; color: #2e2e2e; border: 1px solid #d8d1df; border-radius: 8px; box-shadow: 0 8px 24px rgb(38 0 79 / .16);
    font: 400 12px/16px Inter, system-ui, sans-serif;
  }
  .head { display: flex; gap: 8px; justify-content: space-between; margin-bottom: 8px; padding-bottom: 8px; border-bottom: 1px solid #e9e5ed; }
  .title { overflow: hidden; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
  .class, .token { color: #616161; font-family: ui-monospace, Consolas, monospace; font-size: 11px; }
  .class { flex: none; max-width: 50%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  dl { display: grid; grid-template-columns: 84px minmax(0, 1fr); gap: 6px 8px; margin: 0; }
  dt { color: #616161; }
  dd { margin: 0; }
  .token { display: block; overflow-wrap: anywhere; }
  .swatch {
    display: inline-block; width: 12px; height: 12px; margin-right: 6px; vertical-align: -2px; border-radius: 3px;
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / .2);
    background: linear-gradient(var(--color), var(--color)), repeating-conic-gradient(#ccc 0 25%, #fff 0 50%) 0 0 / 6px 6px;
  }
`

/** The Docs page around this example, when it is in one. */
const page = (() => {
  try {
    return window.parent !== window && window.parent.location.pathname === window.location.pathname ? window.parent : undefined
  } catch {
    return undefined
  }
})()
const view = page ?? window

const isOn = () => (page ?? window).document.documentElement.hasAttribute('data-inspect')

let host: HTMLElement | undefined
let outline: HTMLElement | undefined
let timer: number | undefined
let pointer: { x: number; y: number } | undefined

function clear() {
  host?.remove()
  outline?.remove()
}

/** What to inspect at the pointer: the smallest element, in an example and not in the page around it. */
function target(): Element | undefined {
  if (!pointer) return undefined
  let el = document.elementFromPoint(pointer.x, pointer.y)
  el = el?.closest('svg') ?? el
  if (!el || el.matches('html, body, #storybook-root') || el.closest('.sbdocs')) return undefined
  // The pictures of the states have names around them, which aren't part of the component
  if (document.querySelector('[data-inspect-area]') && !el.parentElement?.closest('[data-inspect-area]')) return undefined
  return el
}

function content({ title, className, rows }: Details): Node[] {
  const make = (tag: string, name: string, text = '') => Object.assign(view.document.createElement(tag), { className: name, textContent: text })
  const head = make('div', 'head')
  head.append(make('span', 'title', title), make('span', 'class', className))
  const list = make('dl', '')
  for (const { label, value, color, token } of rows) {
    const dd = make('dd', '')
    if (color) {
      const swatch = make('span', 'swatch')
      swatch.style.setProperty('--color', color)
      dd.append(swatch)
    }
    dd.append(value)
    if (token) dd.append(make('span', 'token', token))
    list.append(make('dt', '', label), dd)
  }
  return [head, list]
}

/** Under the element, or over it when there is no room, or beside it. */
function place(box: HTMLElement, el: Element) {
  const frame = page ? window.frameElement!.getBoundingClientRect() : { left: 0, top: 0 }
  const rect = el.getBoundingClientRect()
  const [left, right] = [rect.left + frame.left, rect.right + frame.left]
  const [top, bottom] = [rect.top + frame.top, rect.bottom + frame.top]
  const { width, height } = box.getBoundingClientRect()
  // Without the scrollbars
  const { clientWidth, clientHeight } = view.document.documentElement
  const [maxX, maxY] = [clientWidth - width - 8, clientHeight - height - 8]
  let x = left, y = bottom + 8
  if (y > maxY) {
    y = top - height - 8
    if (y < 8) {
      y = top
      x = right + 8 <= maxX ? right + 8 : left - width - 8
    }
  }
  box.style.left = `${Math.max(8, Math.min(x, maxX))}px`
  box.style.top = `${Math.max(8, Math.min(y, maxY))}px`
}

function update() {
  const el = target()
  if (!el) return clear()
  if (!host) {
    host = view.document.createElement('div')
    host.setAttribute('aria-hidden', 'true')
    host.attachShadow({ mode: 'open' }).innerHTML = `<style>${CSS}</style><div class="box"></div>`
  }
  outline ??= Object.assign(document.createElement('div'), { ariaHidden: 'true' })
  if (!host.isConnected) view.document.body.append(host)
  if (!outline.isConnected) document.body.append(outline)

  const rect = el.getBoundingClientRect()
  outline.style.cssText = `position: fixed; z-index: 2147483646; pointer-events: none; box-sizing: border-box; outline: 1px solid #0d6efd; outline-offset: 2px;
    left: ${rect.left}px; top: ${rect.top}px; width: ${rect.width}px; height: ${rect.height}px`
  const box = host.shadowRoot!.querySelector<HTMLElement>('.box')!
  box.replaceChildren(...content(detailsOf(el)))
  place(box, el)
}

const onMove = (event: PointerEvent) => {
  pointer = { x: event.clientX, y: event.clientY }
  update()
}
const onLeave = () => {
  pointer = undefined
  clear()
}

function apply() {
  const root = document.documentElement
  if (page) root.toggleAttribute('data-inspect', isOn())
  if (isOn() === (timer !== undefined)) return
  if (isOn()) {
    document.addEventListener('pointermove', onMove)
    root.addEventListener('pointerleave', onLeave)
    // A key, a click, a scroll or the end of a transition changes what is under a still mouse
    timer = window.setInterval(() => pointer && update(), 200)
  } else {
    document.removeEventListener('pointermove', onMove)
    root.removeEventListener('pointerleave', onLeave)
    window.clearInterval(timer)
    timer = undefined
    onLeave()
  }
}

export function startInspect() {
  if (page) {
    new MutationObserver(apply).observe(page.document.documentElement, { attributeFilter: ['data-inspect'] })
    apply()
    return
  }
  const follow = ({ globals }: { globals: Globals }) => {
    // The examples in a Docs page send it these events too, with their own values: ask for the page's
    const { inspect } = window.__STORYBOOK_PREVIEW__?.storyStoreValue?.userGlobals.get() ?? globals
    document.documentElement.toggleAttribute('data-inspect', !!inspect)
    apply()
  }
  void addons.ready().then((channel) => {
    channel.on(SET_GLOBALS, follow)
    channel.on(GLOBALS_UPDATED, follow)
  })
}
