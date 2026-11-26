import './App.css'
import { TooltipGroup } from './components/floating.tsx'
import { ScalePicker } from './widgets/ScalePicker.tsx'
import { TemperamentPicker } from './widgets/TemperamentPicker.tsx'
import { KeyFinder, KeyFinderButton } from './widgets/finder/KeyFinder.tsx'
import { Keyboard } from './widgets/keyboard/Keyboard.tsx'

/**
 * The app shell: a header, a scrolling work area for widgets, and the
 * keyboard fixed along the bottom.
 */
export default function App() {
  return (
    <TooltipGroup>
      <div className="app">
        <header className="app-header">
          <h1 className="app-title">Sonitor</h1>
          <div className="app-tools">
            <ScalePicker />
            <TemperamentPicker />
            <KeyFinderButton />
          </div>
        </header>
        {/* The work area. Popover tools float over it, leaving the keyboard free. */}
        <div className="app-work">
          <main className="app-main" />
          <KeyFinder />
        </div>
        <Keyboard />
      </div>
    </TooltipGroup>
  )
}
