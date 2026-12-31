import type { Meta, StoryObj } from '@storybook/react-vite'
import { RespondentsTable } from '../../components/RespondentsTable'
import { measurable, ownFrame } from './storyParts'
import { RowStatesExample } from './TableStates'

/** One respondent, with a number and a menu. */
const meta: Meta = {
  title: 'Components/Table/Row',
  component: RespondentsTable,
  parameters: ownFrame,
}

export default meta
type Story = StoryObj

export const Row: Story = {
  // A picture for people: its code would mislead an LLM
  tags: ['!manifest'],
  parameters: { docs: { codePanel: false, story: { height: '405px' } } },
  decorators: [measurable],
  render: () => <RowStatesExample />,
}
