/**
 * The keyboard's option row: instrument, volume, octave, and the switches for
 * note names, computer keyboard playing, and MIDI input.
 */

import { audioState } from '../../audio/engine.ts'
import { INSTRUMENTS } from '../../audio/instruments.ts'
import { Select, Toggle } from '../../components/controls.tsx'
import { midiState } from '../../input/midi.ts'
import type { MidiStatus } from '../../input/midi.ts'
import { panic } from '../../input/player.ts'
import { useStore } from '../../lib/store.ts'
import { ALL_MIDI_INPUTS, MAX_OCTAVE, MIN_OCTAVE, settings } from '../../state/settings.ts'

const INSTRUMENT_OPTIONS = INSTRUMENTS.map(({ id, name }) => ({ value: id, label: name }))

/** Tooltip for the MIDI button in each state. */
const MIDI_TITLES: Record<MidiStatus, string> = {
  off: 'Play from a MIDI controller',
  pending: 'Waiting for permission to use MIDI',
  on: 'MIDI input is on',
  denied: 'MIDI access was blocked. Allow it in the browser’s site settings.',
  unsupported: 'This browser does not support MIDI input',
}

export function KeyboardHeader() {
  const { instrument, volume, octave, labels, computerKeys, midi, midiInput } = useStore(settings, (state) => state)
  const audioStatus = useStore(audioState, (state) => state.status)
  const midiStatus = useStore(midiState, (state) => state.status)
  const midiInputs = useStore(midiState, (state) => state.inputs)

  const midiOptions = [
    { value: ALL_MIDI_INPUTS, label: midiInputs.length === 0 ? 'No devices' : 'All devices' },
    ...midiInputs.map(({ id, name }) => ({ value: id, label: name })),
  ]
  // A device that was bound earlier may not be plugged in right now.
  const boundInput = midiOptions.some((option) => option.value === midiInput) ? midiInput : ALL_MIDI_INPUTS

  return (
    <div className="keyboard-header" role="toolbar" aria-label="Keyboard options">
      <h2 className="keyboard-title">Keyboard</h2>

      <Select
        label="Instrument"
        value={instrument}
        options={INSTRUMENT_OPTIONS}
        onChange={(value) => settings.set({ instrument: value })}
      />
      {/* Only shown when there is something to say. */}
      {audioStatus !== 'ready' && (
        <span className={`status ${audioStatus}`} role="status">
          {audioStatus === 'loading' ? 'Loading' : 'Load failed'}
        </span>
      )}

      <label className="field">
        <span>Vol</span>
        <input
          type="range"
          className="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(event) => settings.set({ volume: Number(event.target.value) })}
        />
      </label>

      <div className="field" role="group" aria-label="Octave">
        <span>Oct</span>
        <button
          type="button"
          className="button square"
          title="Octave down (Z)"
          disabled={octave <= MIN_OCTAVE}
          onClick={() => settings.set({ octave: octave - 1 })}
        >
          -
        </button>
        <output className="readout">C{octave}</output>
        <button
          type="button"
          className="button square"
          title="Octave up (X)"
          disabled={octave >= MAX_OCTAVE}
          onClick={() => settings.set({ octave: octave + 1 })}
        >
          +
        </button>
      </div>

      <Toggle pressed={labels} onChange={(value) => settings.set({ labels: value })} title="Show note names on every key">
        Names
      </Toggle>

      <Toggle
        pressed={computerKeys}
        onChange={(value) => settings.set({ computerKeys: value })}
        title="Play notes from the computer keyboard (A to ' for notes, Z/X octave, C/V velocity)"
      >
        Typing
      </Toggle>

      <Toggle
        pressed={midi && midiStatus === 'on'}
        onChange={(value) => settings.set({ midi: value })}
        title={MIDI_TITLES[midiStatus]}
        disabled={midiStatus === 'unsupported' || midiStatus === 'pending'}
      >
        MIDI
      </Toggle>
      {midiStatus === 'on' && (
        <Select
          label="MIDI device"
          value={boundInput}
          options={midiOptions}
          onChange={(value) => settings.set({ midiInput: value })}
        />
      )}
      {midiStatus === 'denied' && (
        <span className="status error" role="status">
          Blocked
        </span>
      )}

      <button type="button" className="button push-end" title="Stop all sound" onClick={panic}>
        Panic
      </button>
    </div>
  )
}
