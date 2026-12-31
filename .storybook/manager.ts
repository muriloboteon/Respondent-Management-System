import { SearchIcon } from '@storybook/icons'
import { createElement } from 'react'
import { ToggleButton } from 'storybook/internal/components'
import { addons, types, useGlobals } from 'storybook/manager-api'

// Storybook's own shortcuts (single letters, Alt+arrows) would run while someone tries a component's keys.
addons.setConfig({ enableShortcuts: false })

const CODE_PANEL = 'storybook/docs/panel'

// Code comes first in the panel under an example. Storybook has no setting for the order: it shows the tabs
// as they were added. This file loads after its own addons, so all of them are here to be put in order.
addons.register('respondent-hub/panel-order', () => {
  const panels = addons.getElements(types.PANEL)
  const { [CODE_PANEL]: code, ...others } = panels
  if (!code) return
  for (const id of Object.keys(others)) delete panels[id]
  Object.assign(panels, others)
})

/** Shows the font, colors, tokens and spacing of what the mouse is over (see inspect/inspect.ts). */
function InspectButton() {
  const [{ inspect }, updateGlobals] = useGlobals()
  return createElement(
    ToggleButton,
    {
      pressed: !!inspect,
      padding: 'small',
      variant: 'ghost',
      ariaLabel: false,
      tooltip: 'Show the font, colors and spacing of what you point at',
      // One at a time: Measure would cover the element with its own colors
      onClick: () => updateGlobals(inspect ? { inspect: false } : { inspect: true, measureEnabled: false }),
    },
    createElement(SearchIcon),
    'Inspect',
  )
}

addons.register('respondent-hub/inspect', () => {
  addons.add('respondent-hub/inspect/tool', {
    type: types.TOOL,
    title: 'Inspect',
    match: ({ viewMode, tabId }) => !tabId && (viewMode === 'story' || viewMode === 'docs'),
    render: () => createElement(InspectButton),
  })
})
