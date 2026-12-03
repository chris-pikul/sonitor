import './App.css'
import { Group } from './components/controls.tsx'
import { TooltipGroup } from './components/floating.tsx'
import { ScalePicker } from './widgets/ScalePicker.tsx'
import { ChordDock } from './widgets/chords/ChordDock.tsx'
import { TempoControl } from './widgets/TempoControl.tsx'
import { TuningControl } from './widgets/TuningControl.tsx'
import { KeyFinder, KeyFinderButton } from './widgets/finder/KeyFinder.tsx'
import { Instrument } from './widgets/instrument/Instrument.tsx'
import { CommandPalette, PaletteButton } from './widgets/rack/CommandPalette.tsx'
import { Launcher, LauncherButton } from './widgets/rack/Launcher.tsx'
import { Rack } from './widgets/rack/Rack.tsx'
import { WorkspaceControl } from './widgets/rack/WorkspaceControl.tsx'

/**
 * The app shell: a header, a work area, and the instrument panel fixed along
 * the bottom. The work area holds the rack of tools the user has open, and
 * the chord reference docked at the right; the instruments and the chord
 * reference are always present, everything in the rack is optional (see
 * widgets/registry.ts).
 */
export default function App() {
  return (
    <TooltipGroup>
      <div className="app">
        <header className="app-header">
          <h1 className="app-title">Sonitor</h1>
          <div className="app-tools">
            <ScalePicker />
            <TempoControl />
            <TuningControl />
            <WorkspaceControl />
            <Group label="Tools">
              <LauncherButton />
              <KeyFinderButton />
              <PaletteButton />
            </Group>
          </div>
        </header>
        {/*
          The work area: the rack, and the chord reference docked at the right.
          Overlays (the launcher, the key finder, the command palette) float over
          the rack, leaving the dock and the instruments free.
        */}
        <div className="app-work">
          <div className="app-modules">
            <main className="app-main">
              <Rack />
            </main>
            <Launcher />
            <KeyFinder />
            <CommandPalette />
          </div>
          <ChordDock />
        </div>
        <Instrument />
      </div>
    </TooltipGroup>
  )
}
