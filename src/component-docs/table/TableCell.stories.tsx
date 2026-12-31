import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fireEvent, userEvent, within } from 'storybook/test'
import { RespondentsTable } from '../../components/RespondentsTable'
import { cellOf, inDocsPage, measurable, ownFrame } from './storyParts'
import { TableExample } from './TableExample'
import { CellStatesExample } from './TableStates'
import { usage } from './usage'

/** A value in the table, edited in place. */
const meta: Meta = {
  title: 'Components/Table/Cell',
  component: RespondentsTable,
  parameters: ownFrame,
}

export default meta
type Story = StoryObj

export const States: Story = {
  // A picture for people: its code would mislead an LLM
  tags: ['!manifest'],
  parameters: { docs: { codePanel: false, story: { height: '360px' } } },
  decorators: [measurable],
  render: () => <CellStatesExample />,
}

export const EditingText: Story = {
  parameters: { docs: { source: { code: usage.textCell } } },
  render: () => <TableExample rows={4} show={['email', 'phone']} />,
  play: async ({ canvasElement }) => {
    if (inDocsPage()) return
    await userEvent.dblClick(cellOf(canvasElement, 'email'))
    await expect(canvasElement.querySelector('.cell-input')).toHaveFocus()
  },
}

export const WithError: Story = {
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

export const WithOptionsMenu: Story = {
  parameters: { docs: { source: { code: usage.optionsCell }, story: { height: '340px' } } },
  render: () => <TableExample rows={4} from={4} show={['role', 'timezone']} />,
  play: async ({ canvasElement }) => {
    if (inDocsPage()) return
    await userEvent.dblClick(cellOf(canvasElement, 'role', 0))
    await expect(await within(document.body).findByRole('menuitemradio', { name: 'Backup' })).toBeVisible()
  },
}
