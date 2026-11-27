import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/share-tech-mono/latin-400.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/controls.css'
import './styles/floating.css'
import './styles/dropdown.css'
import './styles/panel.css'
import App from './App.tsx'
import { startAudio } from './audio/engine.ts'
import { startTuning } from './state/tuning.ts'

// Begin loading the selected instrument straight away, before React renders.
startAudio()
startTuning()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
