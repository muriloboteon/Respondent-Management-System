import type { Preview } from '@storybook/react-vite'
// The same styles as the prototype, in the same order (see src/main.tsx)
import '../src/styles/ds.css'
import '../src/styles/tokens.css'
import '../src/styles/app.css'
import './docs.css'
import { startInspect } from './inspect/inspect'

startInspect()

const preview: Preview = {
  parameters: { layout: 'fullscreen' },
  // The Inspect button (see manager.ts)
  initialGlobals: { inspect: false },
}

export default preview
