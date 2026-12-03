/**
 * The frequency finder: notes and hertz, both ways, in the app's tuning.
 *
 * Type a note to get its frequency (with its period, wavelength and how far
 * the temperament moves it from equal temperament), or a frequency to find
 * the nearest note and how far off it is. Below, a table of every note from
 * octave 0 to 8 in the current tuning; click one to hear it. The last note
 * played on any input is marked in the table.
 *
 * Reference pitch and temperament come from the header's tuning control.
 */

import { useState } from 'react'
import { IconButton } from '../../components/controls.tsx'
import { NumberField } from '../../components/NumberField.tsx'
import { Panel, Section } from '../../components/Panel.tsx'
import { audition } from '../../input/audition.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import { settings } from '../../state/settings.ts'
import {
  OCTAVE,
  STANDARD_TUNING,
  centsBetween,
  findTemperament,
  formatNote,
  formatNumber,
  midiToFrequency,
  nearestNote,
  parseNote,
  pitchClass,
  spellInScale,
  toMidi,
  wavelength,
} from '../../theory/index.ts'
import './frequency.css'

/** Octaves in the table: 0 to 8 covers a piano and then some. */
const OCTAVES = Array.from({ length: 9 }, (_, index) => index)

/** Frequencies the Hz field accepts. */
const MIN_HZ = 8
const MAX_HZ = 20_000

const hz = (value: number) => `${formatNumber(value, 2)} Hz`
const cents = (value: number) => `${value > 0 ? '+' : ''}${formatNumber(value, 1)} cents`

/** A length in metres, or centimetres when short. */
function metres(value: number): string {
  return value >= 1 ? `${formatNumber(value, 2)} m` : `${formatNumber(value * 100, 1)} cm`
}

export function FrequencyPanel() {
  const tuning = useStore(session, (state) => state.tuning)
  const scale = useStore(session, (state) => state.scale)
  const lastNote = useStore(session, (state) => state.lastNote)
  const temperament = useStore(settings, (state) => state.temperament)

  const [noteText, setNoteText] = useState('A4')
  const [frequency, setFrequency] = useState(440)

  const typed = parseNote(noteText)
  const note = typed && { ...typed, octave: typed.octave ?? 4 }
  const midi = note && toMidi(note)
  const noteHz = midi !== undefined ? midiToFrequency(midi, tuning) : undefined
  const equalHz = midi !== undefined ? midiToFrequency(midi, { ...STANDARD_TUNING, a4: tuning.a4 }) : undefined

  const found = nearestNote(frequency, tuning)
  const foundName = formatNote(spellInScale(found.midi, scale))

  return (
    <Panel title="Frequency">
      <dl className="facts">
        <dt>Tuning</dt>
        <dd>
          A4 = {formatNumber(tuning.a4, 2)} Hz, {findTemperament(temperament).name}{' '}
          <span className="quiet">(set in the header)</span>
        </dd>
      </dl>

      <Section label="Note to frequency">
        <div className="control-row">
          <input
            className="text-input frequency-note"
            type="text"
            aria-label="Note, with an octave: A4, C#3, Bb2"
            aria-invalid={noteText.trim() !== '' && !typed}
            placeholder="A4"
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
          />
          <IconButton
            icon="play"
            label="Play it"
            disabled={midi === undefined}
            onClick={() => midi !== undefined && audition([midi])}
          />
        </div>
        {note && noteHz !== undefined && equalHz !== undefined ? (
          <dl className="facts">
            <dt>Frequency</dt>
            <dd>{hz(noteHz)}</dd>
            <dt>Period</dt>
            <dd>{formatNumber(1000 / noteHz, 3)} ms</dd>
            <dt>Wavelength</dt>
            <dd>{metres(wavelength(noteHz))} <span className="quiet">in air</span></dd>
            <dt>MIDI</dt>
            <dd>{midi}</dd>
            <dt>Vs equal</dt>
            <dd>
              {cents(centsBetween(equalHz, noteHz))} <span className="quiet">({hz(equalHz)} in equal temperament)</span>
            </dd>
          </dl>
        ) : (
          <p className="panel-subline">Type a note with an octave, such as A4, C#3 or Bb2.</p>
        )}
      </Section>

      <Section label="Frequency to note">
        <div className="control-row">
          <NumberField
            label="Frequency in hertz"
            value={frequency}
            min={MIN_HZ}
            max={MAX_HZ}
            step={1}
            fineStep={0.1}
            decimals={2}
            onChange={setFrequency}
          />
          <span className="number-unit">Hz</span>
          <IconButton icon="play" label={`Play ${foundName}`} onClick={() => audition([found.midi])} />
        </div>
        <dl className="facts">
          <dt>Nearest</dt>
          <dd>
            {foundName} <span className="quiet">{cents(found.cents)}</span>
          </dd>
          <dt>Exactly</dt>
          <dd>{hz(midiToFrequency(found.midi, tuning))}</dd>
          <dt>Wavelength</dt>
          <dd>{metres(wavelength(frequency))}</dd>
        </dl>
      </Section>

      <Section label="Every note">
        <div className="frequency-table-wrap">
          <table className="data-table frequency-table">
            <thead>
              <tr>
                <th scope="col">Note</th>
                {OCTAVES.map((octave) => (
                  <th scope="col" key={octave}>
                    {octave}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: OCTAVE }, (_, chroma) => (
                <tr key={chroma}>
                  <th scope="row">{formatNote(pitchClass(spellInScale(chroma + 60, scale)))}</th>
                  {OCTAVES.map((octave) => {
                    const cellMidi = (octave + 1) * OCTAVE + chroma
                    const value = midiToFrequency(cellMidi, tuning)
                    const name = formatNote(spellInScale(cellMidi, scale))
                    return (
                      <td key={octave} className={cellMidi === lastNote ? 'is-last' : undefined}>
                        <button
                          type="button"
                          className="cell-button"
                          aria-label={`Play ${name}, ${hz(value)}`}
                          onClick={() => audition([cellMidi])}
                        >
                          {formatNumber(value, value < 100 ? 2 : 1)}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="panel-subline">Hz, in the current tuning. Click to hear; the last note played is marked.</p>
      </Section>
    </Panel>
  )
}
