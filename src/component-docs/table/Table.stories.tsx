import type { Meta, StoryObj } from '@storybook/react-vite'
import { RespondentsTable } from '../../components/RespondentsTable'
import { ownFrame } from './storyParts'
import { TableExample } from './TableExample'
import { usage } from './usage'

/** Rows of respondents that people read, sort and edit in place, as in a spreadsheet. */
const meta: Meta = {
  title: 'Components/Table',
  component: RespondentsTable,
  parameters: ownFrame,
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

export const Default: Story = {
  parameters: { docs: { source: { code: usage.table }, story: { height: '400px' } } },
  render: () => <TableExample rows={20} show={['pid', 'qualification', 'interviews', 'role', 'fav', 'email', 'phone', 'timezone', 'source']} />,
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
