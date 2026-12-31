import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { expect, fireEvent, userEvent, within } from 'storybook/test'
import { RespondentsTable } from '../../components/RespondentsTable'
import { TableExample } from './TableExample'
import { CellStatesExample, HeaderStatesExample, HeaderTypesExample, Measuring, RowStatesExample } from './TableStates'
import { usage } from './usage'

/** Rows of respondents that people read, sort and edit in place, as in a spreadsheet. */
const meta: Meta = {
  title: 'Components/Table',
  component: RespondentsTable,
  parameters: {
    // Each example in its own frame: the table finds its cells and menus by looking at the whole page.
    docs: { story: { inline: false, height: '260px' }, canvas: { sourceState: 'none' } },
    controls: { disable: true },
  },
  argTypes: {
    table: { description: 'The TanStack table: columns, rows and state. Its `meta` has what the cells call to save, add and open things.' },
    pinLimit: { description: 'The most width that pinned columns can take, in px. Half of the visible width.' },
    onWidthChange: { description: 'The visible width of the table, each time it changes. Used for `pinLimit`.' },
    onScrolledChange: { description: 'Whether the table is scrolled away from its top.' },
    loading: { description: 'Shows gray bars in place of the rows.' },
    emptyState: { description: 'Shown when no row is left. Without it, only the entry row shows.' },
  },
}

export default meta
type Story = StoryObj

/**
 * On the documentation page every example is on screen at once, and one that opened a field by itself
 * would take the focus and scroll the page. There the reader does the steps; alone, the example does them.
 */
const inDocsPage = () => window.parent !== window && window.parent.document.querySelector('#storybook-docs') !== null

const cellOf = (canvasElement: HTMLElement, column: string, row = 1) =>
  canvasElement.querySelectorAll<HTMLElement>(`.tbody .td[data-col="${column}"] .cell-edit`)[row]

/** Lets the Measure tool reach the parts of a picture. */
const measurable: Decorator = (Story, { globals }) => (
  <Measuring value={!!globals.measureEnabled}>
    <Story />
  </Measuring>
)

export const Default: Story = {
  parameters: { docs: { source: { code: usage.table }, story: { height: '400px' } } },
  render: () => <TableExample rows={20} show={['pid', 'qualification', 'interviews', 'role', 'fav', 'email', 'phone', 'timezone', 'source']} />,
}

export const HeaderTypes: Story = {
  // A picture for people: its code would mislead an LLM
  tags: ['!manifest'],
  parameters: { docs: { codePanel: false, story: { height: '200px' } } },
  decorators: [measurable],
  render: () => <HeaderTypesExample />,
}

export const HeaderStates: Story = {
  // A picture for people: its code would mislead an LLM
  tags: ['!manifest'],
  parameters: { docs: { codePanel: false, story: { height: '390px' } } },
  decorators: [measurable],
  render: () => <HeaderStatesExample />,
}

export const CellStates: Story = {
  // A picture for people: its code would mislead an LLM
  tags: ['!manifest'],
  parameters: { docs: { codePanel: false, story: { height: '360px' } } },
  decorators: [measurable],
  render: () => <CellStatesExample />,
}

export const RowStates: Story = {
  // A picture for people: its code would mislead an LLM
  tags: ['!manifest'],
  parameters: { docs: { codePanel: false, story: { height: '405px' } } },
  decorators: [measurable],
  render: () => <RowStatesExample />,
}

export const EditingTextCell: Story = {
  parameters: { docs: { source: { code: usage.textCell } } },
  render: () => <TableExample rows={4} show={['email', 'phone']} />,
  play: async ({ canvasElement }) => {
    if (inDocsPage()) return
    await userEvent.dblClick(cellOf(canvasElement, 'email'))
    await expect(canvasElement.querySelector('.cell-input')).toHaveFocus()
  },
}

export const CellWithError: Story = {
  parameters: { docs: { source: { code: usage.error }, story: { height: '300px' } } },
  render: () => <TableExample rows={4} show={['email', 'phone']} />,
  play: async ({ canvasElement }) => {
    if (inDocsPage()) return
    await userEvent.dblClick(cellOf(canvasElement, 'email'))
    // Set in one go: simulated typing loses letters in this field. A real keyboard doesn't.
    await fireEvent.change(canvasElement.querySelector('.cell-input')!, { target: { value: 'ana' } })
    await userEvent.keyboard('{Enter}')
    await expect(await within(document.body).findByText('Enter an email like name@example.com.')).toBeVisible()
    await expect(canvasElement.querySelector('.cell-input')).toHaveValue('ana')
  },
}

export const CellWithOptionsMenu: Story = {
  parameters: { docs: { source: { code: usage.optionsCell }, story: { height: '340px' } } },
  render: () => <TableExample rows={4} from={4} show={['role', 'timezone']} />,
  play: async ({ canvasElement }) => {
    if (inDocsPage()) return
    await userEvent.dblClick(cellOf(canvasElement, 'role', 0))
    await expect(await within(document.body).findByRole('menuitemradio', { name: 'Backup' })).toBeVisible()
  },
}

export const SortedColumn: Story = {
  parameters: { docs: { source: { code: usage.sorted }, story: { height: '380px' } } },
  render: () => <TableExample rows={6} from={4} show={['pid', 'role', 'email', 'source']} sorted={{ id: 'respondent', desc: false }} />,
}

export const FilteredColumn: Story = {
  parameters: { docs: { source: { code: usage.filtered } } },
  render: () => (
    <TableExample
      rows={3}
      show={['role', 'email', 'source']}
      filter={{ column: 'role', text: 'Role is Main', keeps: (r) => r.role === 'Main' }}
    />
  ),
}

export const PinnedColumns: Story = {
  parameters: { docs: { source: { code: usage.pinned }, story: { height: '320px' } } },
  render: () => (
    <TableExample rows={4} show={['pid', 'email', 'phone', 'timezone', 'source']} pinned={['pid']} widths={{ respondent: 160, pid: 90 }} />
  ),
}

export const Loading: Story = {
  parameters: { docs: { source: { code: usage.loading } } },
  render: () => <TableExample rows={4} show={['pid', 'role', 'email']} state="loading" />,
}

export const NoResults: Story = {
  parameters: { docs: { source: { code: usage.noResults }, story: { height: '340px' } } },
  render: () => <TableExample rows={4} show={['pid', 'role', 'email']} state="no-results" />,
}

export const ViewOnly: Story = {
  parameters: { docs: { source: { code: usage.viewOnly } } },
  render: () => <TableExample rows={4} show={['pid', 'role', 'email']} state="view-only" />,
}
