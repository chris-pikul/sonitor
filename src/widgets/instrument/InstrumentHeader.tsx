/**
 * The instrument panel's option row, arranged like a hardware front panel: captioned
 * sections for which instruments to show, the guitar's tuning, sound, volume,
 * octave, labels, scale display, input, and the chord and frequency readouts.
 */

import { audioState } from '../../audio/engine.ts'
import { INSTRUMENTS } from '../../audio/instruments.ts'
import { Group, IconButton, Switch } from '../../components/controls.tsx'
import { Select } from '../../components/dropdown.tsx'
import { midiState } from '../../input/midi.ts'
import type { MidiStatus } from '../../input/midi.ts'
import { panic } from '../../input/player.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import { ALL_MIDI_INPUTS, MAX_OCTAVE, MIN_OCTAVE, settings } from '../../state/settings.ts'
import {
  chordToRoman,
  formatChord,
  formatNote,
  formatRoman,
  identifyChords,
  midiToFrequency,
  spellInScale,
} from '../../theory/index.ts'
import type { InstrumentView, ScaleDisplay } from '../../state/settings.ts'
import { GuitarControls } from './GuitarControls.tsx'

/** Instruments in two sections: recordings first, then oscillators. */
const INSTRUMENT_ITEMS = (['sampled', 'synth'] as const).map((kind) => ({
  label: kind === 'sampled' ? 'Sampled' : 'Synth',
  options: INSTRUMENTS.filter((instrument) => instrument.kind === kind).map(({ id, name }) => ({
    value: id,
    label: name,
  })),
}))

/** The instruments the panel can show. */
const VIEW_ITEMS: readonly { value: InstrumentView; label: string }[] = [
  { value: 'piano', label: 'Piano' },
  { value: 'guitar', label: 'Guitar' },
  { value: 'both', label: 'Piano and guitar' },
]

/** Positions of the scale display switch, left to right. The labels appear in its tooltip. */
const SCALE_DISPLAY_OPTIONS: readonly { value: ScaleDisplay; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'dim', label: 'Low (dim keys outside the scale)' },
  { value: 'fill', label: 'High (colour keys inside the scale)' },
]

/** Tooltip for the MIDI button in each state. */
const MIDI_TITLES: Record<MidiStatus, string> = {
  off: 'Play from a MIDI controller',
  pending: 'Waiting for permission to use MIDI',
  on: 'MIDI input is on',
  denied: 'MIDI access was blocked. Allow it in the browser’s site settings.',
  unsupported: 'This browser does not support MIDI input',
}

/** What a readout shows when it has nothing to report. */
const EMPTY_READOUT = '--'

/**
 * Names the chord being held, live. The notes are spelled the way the
 * selected scale spells them, so the name follows suit (Bb in F, not A#).
 *
 * A set of notes can often be read as more than one chord (C E G A is C6 or
 * Am7 over C). The first reading, which is the root position one when there
 * is one, is shown at full strength and the others follow in gray.
 *
 * While a scale is being shown on the keys, the right side adds the first
 * reading's roman numeral in that key: `ii7`, `V`, `bIII`. Numerals are
 * measured against the major scale (see theory/roman.ts), so the chord on the
 * third degree of a minor key reads `bIII`. A slash chord's bass is not part
 * of its numeral.
 */
function ChordReadout() {
  const held = useStore(session, (state) => state.held)
  const scale = useStore(session, (state) => state.scale)
  const scaleShown = useStore(settings, (state) => state.scaleDisplay !== 'off')

  const chords = identifyChords(held.map((midi) => spellInScale(midi, scale)))
  const [first, ...others] = chords.map((chord) => formatChord(chord))
  const roman = scale && scaleShown && chords.length > 0 ? formatRoman(chordToRoman(chords[0], scale.tonic)) : undefined

  return (
    <Group label="Chord">
      <output className={first ? 'readout chord' : 'readout chord is-off'} aria-live="polite">
        {first ?? EMPTY_READOUT}
        {others.length > 0 && <span className="readout-alternates"> {others.join(' ')}</span>}
      </output>
      {/* Always takes its space, so the panel does not shift when a numeral appears. */}
      <output className="readout roman" aria-label="Roman numeral" aria-live="polite">
        {/* The inner span is the inverted block, sized to the numeral; the output keeps a fixed width. */}
        {roman && <span className="roman-block">{roman}</span>}
      </output>
    </Group>
  )
}

/**
 * The frequency mini-tool: a toggle, and a readout of the last note played
 * with its frequency in the session's tuning (reference pitch and
 * temperament), such as `A4 440.00 Hz`. It follows the tuning live, so
 * changing the temperament updates the number for the same note.
 */
function FrequencyReadout() {
  const enabled = useStore(settings, (state) => state.frequency)
  const lastNote = useStore(session, (state) => state.lastNote)
  const tuning = useStore(session, (state) => state.tuning)
  const scale = useStore(session, (state) => state.scale)

  const text =
    enabled && lastNote !== undefined
      ? `${formatNote(spellInScale(lastNote, scale))} ${midiToFrequency(lastNote, tuning).toFixed(2)} Hz`
      : EMPTY_READOUT

  return (
    <Group label="Frequency">
      <IconButton
        icon="frequency"
        label="Show the frequency of the last note played"
        pressed={enabled}
        onClick={() => settings.set({ frequency: !enabled })}
      />
      {/* Always present, like every control on the panel; it reads "--" until there is something to show. */}
      <output className={enabled ? 'readout frequency' : 'readout frequency is-off'}>{text}</output>
    </Group>
  )
}

/**
 * Every control is always on the panel, as it would be on hardware. One that
 * cannot be used yet (the scale switch with no scale selected, the MIDI device
 * list with MIDI off) is disabled rather than hidden, so the layout never
 * shifts and it is clear what is there to be used.
 */
export function InstrumentHeader() {
  const collapsed = useStore(settings, (state) => state.instrumentCollapsed)
  const view = useStore(settings, (state) => state.instrumentView)
  const { instrument, volume, octave, labels, scaleDisplay, degrees, computerKeys, midi, midiInput } = useStore(
    settings,
    (state) => state,
  )
  const scaleActive = useStore(session, (state) => state.scale !== undefined)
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
    <div className="instrument-header" role="toolbar" aria-label="Instrument options">
      {/* The title and the button that folds the keys away sit together, like a panel's name plate. */}
      <div className="instrument-title-bar">
        <h2 className="instrument-title">Instrument</h2>
        <IconButton
          icon={collapsed ? 'expand' : 'collapse'}
          label={collapsed ? 'Show the instruments' : 'Hide the instruments'}
          onClick={() => settings.set({ instrumentCollapsed: !collapsed })}
        />
      </div>

      <Group label="View">
        <Select
          label="Instruments to show"
          value={view}
          items={VIEW_ITEMS}
          onChange={(value) => settings.set({ instrumentView: value })}
        />
      </Group>

      <GuitarControls />

      <Group label="Sound">
        <Select
          label="Instrument"
          value={instrument}
          items={INSTRUMENT_ITEMS}
          onChange={(value) => settings.set({ instrument: value })}
        />
        {/* Only shown when there is something to say. */}
        {audioStatus !== 'ready' && (
          <span className={`status ${audioStatus}`} role="status">
            {audioStatus === 'loading' ? 'Loading' : 'Load failed'}
          </span>
        )}
      </Group>

      <Group label="Volume">
        <input
          type="range"
          className="range"
          aria-label="Volume"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(event) => settings.set({ volume: Number(event.target.value) })}
        />
      </Group>

      <Group label="Octave">
        <IconButton
          icon="remove"
          label="Octave down (Z)"
          disabled={octave <= MIN_OCTAVE}
          onClick={() => settings.set({ octave: octave - 1 })}
        />
        <output className="readout">C{octave}</output>
        <IconButton
          icon="add"
          label="Octave up (X)"
          disabled={octave >= MAX_OCTAVE}
          onClick={() => settings.set({ octave: octave + 1 })}
        />
      </Group>

      <Group label="Labels">
        <IconButton
          icon="noteNames"
          label="Show note names on every key"
          pressed={labels}
          onClick={() => settings.set({ labels: !labels })}
        />
        {/* Degrees belong to a scale that is being shown on the keys. */}
        <IconButton
          icon="degrees"
          label="Show each key's degree of the selected scale (1, b3, #4)"
          pressed={degrees}
          disabled={!scaleActive || scaleDisplay === 'off'}
          onClick={() => settings.set({ degrees: !degrees })}
        />
      </Group>

      <Group label="Scale">
        <Switch
          label="Scale display"
          value={scaleDisplay}
          options={SCALE_DISPLAY_OPTIONS}
          disabled={!scaleActive}
          onChange={(value) => settings.set({ scaleDisplay: value })}
        />
      </Group>

      <Group label="Input">
        <IconButton
          icon="typing"
          label="Play notes from the computer keyboard (A to ' for notes, Z/X octave, C/V velocity)"
          pressed={computerKeys}
          onClick={() => settings.set({ computerKeys: !computerKeys })}
        />
        <IconButton
          icon="midi"
          label={MIDI_TITLES[midiStatus]}
          pressed={midi && midiStatus === 'on'}
          disabled={midiStatus === 'unsupported' || midiStatus === 'pending'}
          // Struck through when MIDI cannot be had; the tooltip says why.
          struck={midiStatus === 'denied' || midiStatus === 'unsupported'}
          onClick={() => settings.set({ midi: !midi })}
        />
        <Select
          label="MIDI device"
          value={boundInput}
          items={midiOptions}
          disabled={midiStatus !== 'on'}
          onChange={(value) => settings.set({ midiInput: value })}
        />
      </Group>

      <ChordReadout />

      <FrequencyReadout />

      <Group label="Panic" end>
        <IconButton icon="panic" label="Stop all sound" onClick={panic} />
      </Group>
    </div>
  )
}
