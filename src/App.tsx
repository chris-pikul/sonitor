import './App.css'
import { TooltipGroup } from './components/floating.tsx'
import { ScalePicker } from './widgets/ScalePicker.tsx'
import { ChordReference } from './widgets/chords/ChordReference.tsx'
import { ScalePanel } from './widgets/scale/ScalePanel.tsx'
import { TuningControl } from './widgets/TuningControl.tsx'
import { KeyFinder, KeyFinderButton } from './widgets/finder/KeyFinder.tsx'
import { Instrument } from './widgets/instrument/Instrument.tsx'

/**
 * The app shell: a header, a scrolling work area for widgets, and the
 * instrument panel fixed along the bottom.
 */
export default function App() {
  return (
    <TooltipGroup>
      <div className="app">
        <header className="app-header">
          <h1 className="app-title">Sonitor</h1>
          <div className="app-tools">
            <ScalePicker />
            <TuningControl />
            <KeyFinderButton />
          </div>
        </header>
        {/* The work area. Popover tools float over it, leaving the instruments free. */}
        <div className="app-work">
          <main className="app-main">
            <ScalePanel />
            <ChordReference />
          </main>
          <KeyFinder />
        </div>
        <Instrument />
      </div>
    </TooltipGroup>
  )
}
