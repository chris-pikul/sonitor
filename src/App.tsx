import './App.css'
import { NowPlaying } from './widgets/NowPlaying.tsx'
import { ScalePicker } from './widgets/ScalePicker.tsx'
import { Keyboard } from './widgets/keyboard/Keyboard.tsx'

/**
 * The app shell: a header, a scrolling work area for widgets, and the
 * keyboard fixed along the bottom.
 */
export default function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">Sonitor</h1>
        <ScalePicker />
      </header>
      <main className="app-main">
        <NowPlaying />
      </main>
      <Keyboard />
    </div>
  )
}
