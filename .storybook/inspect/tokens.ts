/**
 * Finds the design token behind a value on screen. The browser only gives the final value (#5b5b5b), and
 * several tokens can share it, so this looks for the style rule that set it and reads the token named there.
 * A token is only returned when the rule gives exactly the value on screen.
 */

type Pseudo = '::before' | '::after' | '::placeholder' | undefined

interface Rule { selector: string; pseudo: Pseudo; style: CSSStyleDeclaration; layer: number; specificity: number; order: number }

const INHERITED = new Set(['color', 'font-size'])
/** The properties that can set each value, the shorthands included. */
const SOURCES: Record<string, string[]> = {
  'color': ['color'],
  'background-color': ['background-color', 'background'],
  'outline-color': ['outline-color', 'outline'],
  'font-size': ['font-size', 'font'],
  'border-top-left-radius': ['border-top-left-radius', 'border-radius'],
  ...Object.fromEntries(['top', 'right', 'bottom', 'left'].map((side) => [
    `border-${side}-color`,
    [`border-${side}-color`, `border-${side}`, `border-${side === 'top' || side === 'bottom' ? 'block' : 'inline'}-color`, 'border-color', 'border'],
  ])),
}

let rules: Rule[] = []
let rootTokens = new Map<string, string>()
let readFrom = ''

/** "a, :is(b, c)" → ["a", ":is(b, c)"] */
function splitList(list: string): string[] {
  const parts: string[] = []
  let depth = 0, start = 0
  for (let i = 0; i < list.length; i++) {
    if ('(['.includes(list[i])) depth++
    else if (')]'.includes(list[i])) depth--
    else if (list[i] === ',' && depth === 0) { parts.push(list.slice(start, i).trim()); start = i + 1 }
  }
  return [...parts, list.slice(start).trim()]
}

/** Close enough to rank two rules: ids, then classes, then tags. `:where()` counts for nothing. */
function specificityOf(selector: string): number {
  let s = selector
  while (/:where\([^()]*\)/.test(s)) s = s.replace(/:where\([^()]*\)/g, '')
  const count = (pattern: RegExp) => s.match(pattern)?.length ?? 0
  return count(/#[\w-]+/g) * 10000 + count(/\.[\w-]+|\[[^\]]*\]|:(?!is|not|has|where|:)[\w-]+/g) * 100 + count(/(^|[\s>+~(])[a-z][\w-]*/g)
}

function readRules() {
  const from = [...document.styleSheets].map((s) => { try { return s.cssRules.length } catch { return 0 } }).join()
  if (from === readFrom) return
  readFrom = from
  rules = []
  rootTokens = new Map()
  const layers: string[] = []
  const layerIndex = (name: string) => (layers.includes(name) ? layers.indexOf(name) : layers.push(name) - 1)
  let order = 0

  const add = (selectors: string, style: CSSStyleDeclaration, layer: number) => {
    if (!style.length) return
    for (const full of splitList(selectors)) {
      const pseudo = full.match(/::(before|after|placeholder)$/)?.[0] as Pseudo
      const selector = pseudo ? full.slice(0, -pseudo.length) || '*' : full
      rules.push({ selector, pseudo, style, layer, specificity: specificityOf(selector), order: order++ })
      if (/^(:root|:host)$/.test(selector)) {
        for (const name of style) if (name.startsWith('--')) rootTokens.set(name, style.getPropertyValue(name).trim())
      }
    }
  }
  const walk = (list: CSSRuleList, layerName: string, parent: string) => {
    const layer = layerName ? layerIndex(layerName) : Infinity
    for (const rule of list) {
      if (rule instanceof CSSStyleRule) {
        const selector = !parent ? rule.selectorText
          : splitList(rule.selectorText).map((s) => (s.includes('&') ? s.replaceAll('&', `:is(${parent})`) : `:is(${parent}) ${s}`)).join(', ')
        add(selector, rule.style, layer)
        walk(rule.cssRules, layerName, selector)
      } else if (rule instanceof CSSLayerStatementRule) {
        rule.nameList.forEach((name) => layerIndex(layerName ? `${layerName}.${name}` : name))
      } else if (rule instanceof CSSLayerBlockRule) {
        walk(rule.cssRules, layerName ? `${layerName}.${rule.name}` : rule.name, parent)
      } else if (rule instanceof CSSMediaRule) {
        if (matchMedia(rule.media.mediaText).matches) walk(rule.cssRules, layerName, parent)
      } else if (rule instanceof CSSSupportsRule) {
        if (CSS.supports(rule.conditionText)) walk(rule.cssRules, layerName, parent)
      } else if ('style' in rule && parent) {
        // Declarations written after a nested rule
        add(parent, rule.style as CSSStyleDeclaration, layer)
      }
    }
  }
  for (const sheet of document.styleSheets) {
    try { walk(sheet.cssRules, '', '') } catch { /* A stylesheet from another site, such as the fonts */ }
  }
}

function matches(el: Element, selector: string): boolean {
  try { return el.matches(selector) } catch { return false }
}

/** What the rules say about these properties, the winning rule first. */
function declared(el: Element, properties: string[], pseudo: Pseudo): { property: string; value: string }[] {
  const found: { property: string; value: string; rank: number[] }[] = []
  const collect = (style: CSSStyleDeclaration, rank: number[]) => {
    for (const property of properties) {
      const value = style.getPropertyValue(property).trim()
      if (value) found.push({ property, value, rank: [style.getPropertyPriority(property) ? 1 : 0, ...rank] })
    }
  }
  if (!pseudo) collect((el as HTMLElement).style, [Infinity, Infinity, 0])
  for (const rule of rules) {
    if (rule.pseudo === pseudo && matches(el, rule.selector)) collect(rule.style, [rule.layer, rule.specificity, rule.order])
  }
  return found.sort((a, b) => {
    const i = a.rank.findIndex((n, k) => n !== b.rank[k])
    return i < 0 ? 0 : b.rank[i] - a.rank[i]
  })
}

const VAR = /var\(\s*(--[\w-]+)\s*(?:,([^()]*(?:\([^()]*\)[^()]*)*))?\)/

/** Puts the real values in place of the var() names. */
function fill(value: string, el: Element, pseudo: Pseudo): string {
  const style = getComputedStyle(el, pseudo)
  for (let i = 0; i < 20 && VAR.test(value); i++) {
    value = value.replace(VAR, (_, name: string, fallback?: string) => style.getPropertyValue(name).trim() || fallback?.trim() || 'unset')
  }
  return value
}

let probe: HTMLElement | undefined
/** What the browser makes of a value: the same form as on the element, so the two can be compared. */
function settle(property: string, value: string, longhand: string): string {
  if (!probe?.isConnected) {
    probe = document.createElement('div')
    probe.style.display = 'none'
    document.documentElement.append(probe)
  }
  probe.style.cssText = 'display: none; border-style: solid; outline-style: solid; transition: none'
  probe.style.setProperty(property, value)
  if (!probe.style.getPropertyValue(property)) return ''
  return getComputedStyle(probe).getPropertyValue(longhand)
}

/** The shared token behind a name: `--row-bg` is the table's own, and stands for a design system color. */
function sharedName(name: string, el: Element, pseudo: Pseudo, depth = 0): string | undefined {
  const root = rootTokens.get(name)
  if (root !== undefined) {
    // Tailwind's copy of a design system token
    const copied = name.startsWith('--color-') && root.match(/^var\((--sys-[\w-]+)\)$/)
    return copied ? copied[1] : name
  }
  if (depth > 5) return undefined
  const value = getComputedStyle(el, pseudo).getPropertyValue(name).trim()
  for (let node: Element | null = el, ps = pseudo; node; ps ? (ps = undefined) : (node = node.parentElement)) {
    for (const d of declared(node, [name], ps)) {
      if (fill(d.value, node, ps) !== value) continue
      const inner = d.value.match(VAR)
      return inner ? sharedName(inner[1], node, ps, depth + 1) : undefined
    }
  }
  return undefined
}

/** The token that gives this element's value, or nothing when it is a plain value. */
export function tokenOf(el: Element, longhand: string, pseudo?: Pseudo): string | undefined {
  readRules()
  const wanted = getComputedStyle(el, pseudo).getPropertyValue(longhand)
  for (let node: Element | null = el, ps = pseudo; node; ps ? (ps = undefined) : (node = node.parentElement)) {
    for (const { property, value } of declared(node, SOURCES[longhand] ?? [longhand], ps)) {
      if (/^(inherit|unset)$/i.test(value)) break
      if (settle(property, fill(value, node, ps), longhand) !== wanted) continue
      if (longhand !== 'color' && /currentcolor/i.test(value)) return tokenOf(node, 'color', ps)
      const names = [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1])
      const exact = names.find((name) => settle(longhand, fill(`var(${name})`, node!, ps), longhand) === wanted)
      if (exact) return sharedName(exact, node, ps)
      const mixed = value.match(/color-mix\([^,]+,\s*var\((--[\w-]+)\)\s*([\d.]+%),\s*transparent\)/)
      return mixed ? `${sharedName(mixed[1], node, ps) ?? mixed[1]} at ${mixed[2]}` : undefined
    }
    if (!INHERITED.has(longhand)) return undefined
  }
  return undefined
}
