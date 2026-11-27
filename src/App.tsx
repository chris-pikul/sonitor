import './App.css'
import { TooltipGroup } from './components/floating.tsx'
import { ScalePicker } from './widgets/ScalePicker.tsx'
import { ChordDock } from './widgets/chords/ChordDock.tsx'
import { CircleOfFifths } from './widgets/circle/CircleOfFifths.tsx'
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
        {/*
          The work area: the modules, flowing in columns, and the chord reference
          docked at the right. Popover tools float over the modules, leaving the
          dock and the instruments free.
        */}
        <div className="app-work">
          <div className="app-modules">
            <main className="app-main">
              {/* The columns sit inside the scrolling area so they grow downward rather than sideways. */}
              <div className="app-columns">
                <ScalePanel />
                <CircleOfFifths />
              </div>
            </main>
            <KeyFinder />
          </div>
          <ChordDock />
        </div>
        <Instrument />
      </div>
    </TooltipGroup>
  )
}
