import type { Meta, StoryObj } from '@storybook/react-vite'
import { RespondentsTable } from '../../components/RespondentsTable'
import { measurable, ownFrame } from './storyParts'
import { TableExample } from './TableExample'
import { HeaderStatesExample, HeaderTypesExample } from './TableStates'
import { usage } from './usage'

/** The header of a column: its name, its sort and its menu. */
const meta: Meta = {
  title: 'Components/Table/Header',
  component: RespondentsTable,
  parameters: ownFrame,
}

export default meta
type Story = StoryObj

export const Types: Story = {
  // A picture for people: its code would mislead an LLM
  tags: ['!manifest'],
  parameters: { docs: { codePanel: false, story: { height: '200px' } } },
  decorators: [measurable],
  render: () => <HeaderTypesExample />,
}

export const States: Story = {
  // A picture for people: its code would mislead an LLM
  tags: ['!manifest'],
  parameters: { docs: { codePanel: false, story: { height: '390px' } } },
  decorators: [measurable],
  render: () => <HeaderStatesExample />,
}

export const Sorted: Story = {
  parameters: { docs: { source: { code: usage.sorted }, story: { height: '380px' } } },
  render: () => <TableExample rows={6} from={4} show={['pid', 'role', 'email', 'source']} sorted={{ id: 'respondent', desc: false }} />,
}

export const Filtered: Story = {
  parameters: { docs: { source: { code: usage.filtered } } },
  render: () => (
    <TableExample
      rows={3}
      show={['role', 'email', 'source']}
      filter={{ column: 'role', text: 'Role is Main', keeps: (r) => r.role === 'Main' }}
    />
  ),
}

export const Pinned: Story = {
  parameters: { docs: { source: { code: usage.pinned }, story: { height: '320px' } } },
  render: () => (
    <TableExample rows={4} show={['pid', 'email', 'phone', 'timezone', 'source']} pinned={['pid']} widths={{ respondent: 160, pid: 90 }} />
  ),
}
