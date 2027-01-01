import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
// The design system first, so our own styles win where both style the same thing.
import './styles/ds.css'
import './styles/tokens.css'
import './styles/app.css'
import './styles/study.css'
import './styles/audience.css'
import './styles/consent.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
