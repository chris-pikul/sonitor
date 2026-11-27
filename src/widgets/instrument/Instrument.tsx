/**
 * The instrument panel: an option row above the instruments, pinned to the
 * bottom of the app. It shows a piano, a guitar neck, or both stacked, as the
 * `instrumentView` setting says. Both are drawn from the same session state,
 * so a note held on one lights up on the other, which makes the panel a way
 * to convert between the two.
 *
 * The panel also owns the lifetime of the two inputs that have an on/off
 * setting, the computer keyboard and MIDI.
 *
 * The instruments can be collapsed out of the way, leaving just the option
 * row. The row keeps working (the chord and frequency readouts, the sound
 * settings), and so do the computer keyboard and MIDI, so notes can still be
 * played and read without the instruments on screen.
 */

import { useEffect } from 'react'
import { attachComputerKeyboard } from '../../input/computerKeyboard.ts'
import { disableMidi, enableMidi } from '../../input/midi.ts'
import { useStore } from '../../lib/store.ts'
import { settings } from '../../state/settings.ts'
import { Fretboard } from './Fretboard.tsx'
import { InstrumentHeader } from './InstrumentHeader.tsx'
import { Piano } from './Piano.tsx'
import './fretboard.css'
import './instrument.css'

export function Instrument() {
  const computerKeys = useStore(settings, (state) => state.computerKeys)
  const midi = useStore(settings, (state) => state.midi)
  const collapsed = useStore(settings, (state) => state.instrumentCollapsed)
  const view = useStore(settings, (state) => state.instrumentView)

  // The attach function returns its own cleanup, which is what an effect wants.
  useEffect(() => (computerKeys ? attachComputerKeyboard() : undefined), [computerKeys])

  useEffect(() => {
    if (!midi) return
    void enableMidi()
    return disableMidi
  }, [midi])

  return (
    <section className="instrument" aria-label="Instrument">
      <InstrumentHeader />
      {/* With both shown, the guitar sits above the piano, so the piano stays along the bottom edge. */}
      {!collapsed && view !== 'piano' && <Fretboard />}
      {!collapsed && view !== 'guitar' && <Piano />}
    </section>
  )
}
