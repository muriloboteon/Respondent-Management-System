import { tokenOf } from './tokens'

/** One line of the box: a name, a value, and the color and token behind it. */
export interface Detail { label: string; value: string; color?: string; token?: string }
export interface Details { title: string; className: string; rows: Detail[] }

const SIDES = ['top', 'right', 'bottom', 'left'] as const
const WEIGHTS: Record<string, string> = { 300: 'light', 400: 'regular', 500: 'medium', 600: 'semibold', 700: 'bold' }

const canvas = document.createElement('canvas')
canvas.width = canvas.height = 1
const pixel = canvas.getContext('2d', { willReadFrequently: true })!

/** Red, green and blue from 0 to 255, and opacity from 0 to 1, for any CSS color. */
function channels(color: string): [number, number, number, number] {
  const rgb = color.match(/^rgba?\(([^)]+)\)$/)
  if (rgb) {
    const [r, g, b, a = 1] = rgb[1].split(/[\s,/]+/).map(Number)
    return [r, g, b, a]
  }
  const srgb = color.match(/^color\(srgb ([^)]+)\)$/)
  if (srgb) {
    const [r, g, b, a = 1] = srgb[1].split(/[\s/]+/).map(Number)
    return [r * 255, g * 255, b * 255, a]
  }
  pixel.clearRect(0, 0, 1, 1)
  pixel.fillStyle = color
  pixel.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data
  return [r, g, b, a / 255]
}

const isClear = (color: string) => channels(color)[3] === 0

function hex(color: string): string {
  const [r, g, b, a] = channels(color)
  const code = `#${[r, g, b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`
  return a < 1 ? `${code} at ${Math.round(a * 100)}%` : code
}

const px = (n: number | string) => `${Math.round(parseFloat(String(n)) * 10) / 10}px`

/** Lines are drawn in whole pixels of the screen: at 125% zoom, a 1px line measures 0.8px. */
const lineWidth = (width: string) => px(Number.isInteger(devicePixelRatio) ? width : Math.ceil(parseFloat(width) - 0.01))

/** "4px top, bottom · 16px left, right", or just "8px" when the four sides are equal. */
function bySide(values: string[]): string {
  const groups = Map.groupBy(SIDES, (_, i) => values[i])
  if (groups.size === 1) return values[0]
  return [...groups].filter(([value]) => value !== '0px').map(([value, sides]) => `${value} ${sides.join(', ').replace('right, left', 'left, right')}`).join(' · ')
}

/** The element and the ones it covers: a cell's content fills the cell, whose ring can't be pointed at. */
function covered(el: Element): Element[] {
  const box = el.getBoundingClientRect()
  const chain = [el]
  for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
    const outer = up.getBoundingClientRect()
    if (SIDES.some((side) => Math.abs(outer[side] - box[side]) > 2)) break
    chain.push(up)
  }
  return chain
}

/** The line on one side: its own, or that of the row or cell that ends at the same place. */
function lineAt(el: Element, side: (typeof SIDES)[number]) {
  const edge = el.getBoundingClientRect()[side]
  for (let node: Element | null = el, i = 0; node && node !== document.body && i < 5; node = node.parentElement, i++) {
    if (Math.abs(node.getBoundingClientRect()[side] - edge) > 2) return undefined
    // The frame around a picture of a state isn't part of the component
    if (node !== el && node.parentElement?.hasAttribute('data-inspect-area')) return undefined
    const style = getComputedStyle(node)
    const width = style.getPropertyValue(`border-${side}-width`)
    const color = style.getPropertyValue(`border-${side}-color`)
    if (parseFloat(width) > 0 && !isClear(color)) return { width: lineWidth(width), color, token: tokenOf(node, `border-${side}-color`) }
  }
  return undefined
}

/** Where the element's text is: in it, in a field, or written by the stylesheet, as the row number is. */
function textOf(el: Element): { text: string; pseudo?: '::before' | '::after' | '::placeholder' } | undefined {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    if (el.value) return { text: el.value }
    return el.placeholder ? { text: el.placeholder, pseudo: '::placeholder' } : undefined
  }
  const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join(' ').trim()
  if (own) return { text: own }
  for (const pseudo of ['::before', '::after'] as const) {
    const { content } = getComputedStyle(el, pseudo)
    if (!/^(none|normal|"")$/.test(content)) return { text: content.startsWith('counter') ? 'Number' : content.replaceAll('"', ''), pseudo }
  }
  return undefined
}

export function detailsOf(el: Element): Details {
  const style = getComputedStyle(el)
  const box = el.getBoundingClientRect()
  const isIcon = el instanceof SVGElement
  const text = isIcon ? undefined : textOf(el)
  const chain = covered(el)
  const rows: Detail[] = []
  const paint = (label: string, color: string, token?: string, before = '') => {
    rows.push({ label, value: before + hex(color), color, token })
  }

  rows.push({ label: 'Size', value: `${Math.round(box.width)}px × ${Math.round(box.height)}px` })

  if (text) {
    const type = getComputedStyle(el, text.pseudo)
    rows.push({ label: 'Font', value: type.fontFamily.split(',')[0].replaceAll('"', '') })
    rows.push({
      label: 'Text size',
      value: `${px(type.fontSize)}${type.lineHeight === 'normal' ? '' : `, ${px(type.lineHeight)} line`}`,
      token: tokenOf(el, 'font-size', text.pseudo),
    })
    rows.push({ label: 'Weight', value: `${type.fontWeight} ${WEIGHTS[type.fontWeight] ?? ''}`.trim() })
    paint('Text color', type.color, tokenOf(el, 'color', text.pseudo))
  }
  if (isIcon) paint('Icon color', style.color, tokenOf(el, 'color'))

  for (let node: Element | null = el; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor
    if (isClear(color)) continue
    paint('Background', color, tokenOf(node, 'background-color'))
    break
  }

  const lines = SIDES.map((side) => ({ side, line: lineAt(el, side) }))
  const sameLine = Map.groupBy(lines.filter((l) => l.line), ({ line }) => `${line!.width} ${line!.color}`)
  for (const group of sameLine.values()) {
    const { width, color, token } = group[0].line!
    paint(group.length === 4 ? 'Line' : `Line ${group.map((l) => l.side).join(', ')}`, color, token, `${width} `)
  }

  for (const node of chain) {
    const s = getComputedStyle(node)
    if (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 && !isClear(s.outlineColor)) {
      paint('Ring', s.outlineColor, tokenOf(node, 'outline-color'), `${lineWidth(s.outlineWidth)} `)
    }
    for (const shadow of s.boxShadow === 'none' ? [] : s.boxShadow.split(/,(?![^(]*\))/)) {
      const color = shadow.match(/(?:rgba?|color|oklab|oklch|lab|lch)\([^)]*\)/)?.[0]
      const [x, y, blur, spread] = shadow.replace(color ?? '', '').match(/-?[\d.]+px/g) ?? []
      if (!color || isClear(color) || [x, y, blur, spread].every((n) => parseFloat(n) === 0)) continue
      const isRing = [x, y, blur].every((n) => parseFloat(n) === 0)
      paint(isRing ? 'Ring' : 'Shadow', color, undefined, isRing ? `${px(spread)} ` : `${[x, y, blur, spread].map(px).join(' ')}, `)
    }
  }

  // A line or a shape that the stylesheet draws, such as the bar that resizes a column
  for (const pseudo of ['::before', '::after'] as const) {
    const s = getComputedStyle(el, pseudo)
    if (isIcon || s.content !== '""' || isClear(s.backgroundColor)) continue
    paint('Drawn part', s.backgroundColor, tokenOf(el, 'background-color', pseudo), `${px(s.width)} × ${px(s.height)}, `)
  }

  const rounded = chain.find((node) => parseFloat(getComputedStyle(node).borderTopLeftRadius) > 0)
  if (rounded) {
    const radius = getComputedStyle(rounded).borderTopLeftRadius
    rows.push({ label: 'Corners', value: parseFloat(radius) > 999 ? 'Round' : radius, token: tokenOf(rounded, 'border-top-left-radius') })
  }
  const padding = SIDES.map((side) => px(style.getPropertyValue(`padding-${side}`)))
  if (padding.some((value) => value !== '0px')) rows.push({ label: 'Padding', value: bySide(padding) })
  if (el.childElementCount > 1 && parseFloat(style.columnGap) > 0) rows.push({ label: 'Gap', value: px(style.columnGap) })

  let opacity = 1
  for (let node: Element | null = el; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity)
  if (opacity < 1) rows.push({ label: 'Opacity', value: `${Math.round(opacity * 100)}%` })

  // The component's own class: the first one, or the last one after a design system part's long Tailwind list
  const names = [...el.classList].filter((name) => !/[:[\]/]/.test(name))
  const className = names.at(names.length > 6 ? -1 : 0)
  return { title: isIcon ? 'Icon' : text ? text.text : 'Box', className: className ? `.${className}` : el.localName, rows }
}
