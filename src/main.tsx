import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/share-tech-mono/latin-400.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/controls.css'
import App from './App.tsx'
import { startAudio } from './audio/engine.ts'

// Begin loading the selected instrument straight away, before React renders.
startAudio()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
