import type { Decorator } from '@storybook/react-vite'
import { Measuring } from './TableStates'

/** What the table's story files share: the whole table, its header, its cells and its rows. */

export const ownFrame = {
  // Each example in its own frame: the table finds its cells and menus by looking at the whole page.
  docs: { story: { inline: false, height: '260px' }, canvas: { sourceState: 'none' } },
  controls: { disable: true },
}

/**
 * On the documentation page every example is on screen at once, and one that opened a field by itself
 * would take the focus and scroll the page. There the reader does the steps; alone, the example does them.
 */
export const inDocsPage = () => window.parent !== window && window.parent.document.querySelector('#storybook-docs') !== null

export const cellOf = (canvasElement: HTMLElement, column: string, row = 1) =>
  canvasElement.querySelectorAll<HTMLElement>(`.tbody .td[data-col="${column}"] .cell-edit`)[row]

/** Lets the Measure tool reach the parts of a picture. */
export const measurable: Decorator = (Story, { globals }) => (
  <Measuring value={!!globals.measureEnabled}>
    <Story />
  </Measuring>
)
