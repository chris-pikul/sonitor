/**
 * The keyboard widget: an option row above a full-width piano keyboard. It
 * also owns the lifetime of the two inputs that have an on/off setting, the
 * computer keyboard and MIDI.
 */

import { useEffect } from 'react'
import { attachComputerKeyboard } from '../../input/computerKeyboard.ts'
import { disableMidi, enableMidi } from '../../input/midi.ts'
import { useStore } from '../../lib/store.ts'
import { settings } from '../../state/settings.ts'
import { KeyboardHeader } from './KeyboardHeader.tsx'
import { Keys } from './Keys.tsx'
import './keyboard.css'

export function Keyboard() {
  const computerKeys = useStore(settings, (state) => state.computerKeys)
  const midi = useStore(settings, (state) => state.midi)

  // The attach function returns its own cleanup, which is what an effect wants.
  useEffect(() => (computerKeys ? attachComputerKeyboard() : undefined), [computerKeys])

  useEffect(() => {
    if (!midi) return
    void enableMidi()
    return disableMidi
  }, [midi])

  return (
    <section className="keyboard" aria-label="Keyboard">
      <KeyboardHeader />
      <Keys />
    </section>
  )
}
