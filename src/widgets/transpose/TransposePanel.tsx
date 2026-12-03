/**
 * Transpose and capo.
 *
 * Transpose: type or bring in a list of chords and move them to another key
 * (spelled for that key) or by a number of semitones (in everyday spelling).
 * The progression builder already follows the working key, so this is for
 * chords written out as symbols: a chart, a song sheet, a riff.
 *
 * Capo: for a key, which open-position shapes play it with a capo and where;
 * and the other way round, what key a set of shapes sounds in at a fret.
 */

import { useState } from 'react'
import { Switch } from '../../components/controls.tsx'
import { Select } from '../../components/dropdown.tsx'
import { NumberField } from '../../components/NumberField.tsx'
import { Panel, Section } from '../../components/Panel.tsx'
import { auditionChord } from '../../input/audition.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import { settings } from '../../state/settings.ts'
import {
  MAJOR,
  MAX_CAPO,
  MINOR,
  OCTAVE,
  OPEN_SHAPE_KEYS,
  capoOptions,
  formatChord,
  formatNote,
  keyInterval,
  parseChord,
  semitoneInterval,
  soundingKey,
  spellScale,
  toChroma,
  transposeChord,
} from '../../theory/index.ts'
import type { Chord, Note } from '../../theory/index.ts'
import { harmonyScale, resolveChords, storedNumerals } from '../progression/model.ts'
import './transpose.css'

type Mode = 'key' | 'semitones'

const MODES = [
  { value: 'key' as const, label: 'To a key' },
  { value: 'semitones' as const, label: 'By semitones' },
]

const QUALITIES = [
  { value: 'major' as const, label: 'Major' },
  { value: 'minor' as const, label: 'Minor' },
]

/** The twelve keys, spelled as keys usually are (Bb, not A#; F#, not Gb). */
const KEY_NOTES: readonly Note[] = Array.from({ length: OCTAVE }, (_, chroma) => spellScale(chroma, MAJOR).tonic)
const KEY_ITEMS = KEY_NOTES.map((note, chroma) => ({ value: String(chroma), label: formatNote(note) }))

/** The progression as chord symbols in the working key. */
function progressionText(): string {
  const scale = harmonyScale(session.get().scale)
  return resolveChords(storedNumerals(settings.get().progression), scale.tonic)
    .map((entry) => formatChord(entry.chord))
    .join(' ')
}

function hasMinorThird(type: { intervals: readonly { steps: number; semitones: number }[] }): boolean {
  return type.intervals.some((interval) => interval.steps === 2 && interval.semitones === 3)
}

function TransposeSection() {
  const scale = useStore(session, (state) => state.scale)
  const [text, setText] = useState(progressionText)
  const [mode, setMode] = useState<Mode>('key')
  const [from, setFrom] = useState(() => toChroma(harmonyScale(scale).tonic))
  const [to, setTo] = useState(() => (toChroma(harmonyScale(scale).tonic) + 2) % OCTAVE)
  const [semitones, setSemitones] = useState(2)

  const tokens = text.split(/\s+/).filter(Boolean)
  const chords = tokens.map((token) => ({ token, chord: parseChord(token) }))
  const unknown = chords.filter((entry) => !entry.chord).map((entry) => entry.token)
  const move = (chord: Chord) =>
    mode === 'key'
      ? transposeChord(chord, keyInterval(KEY_NOTES[from], KEY_NOTES[to]))
      : transposeChord(chord, semitoneInterval(semitones), true)
  const moved = chords.flatMap((entry) => (entry.chord ? [move(entry.chord)] : []))
  const shift = mode === 'key' ? (to - from + OCTAVE) % OCTAVE : ((semitones % OCTAVE) + OCTAVE) % OCTAVE

  return (
    <Section label="Transpose chords">
      <div className="control-row">
        <input
          className="text-input"
          type="text"
          aria-label="Chords to transpose, separated by spaces"
          aria-invalid={unknown.length > 0}
          placeholder="Chords: Dm7 G7 Cmaj7"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <div className="control-row">
        <button type="button" className="button" onClick={() => setText(progressionText())}>
          From the progression
        </button>
        <Switch label="Transpose" value={mode} options={MODES} onChange={setMode} />
        <span className="number-unit">{mode === 'key' ? 'to a key' : 'by semitones'}</span>
      </div>
      <div className="control-row">
        {mode === 'key' ? (
          <>
            <span className="quiet">From</span>
            <Select label="From key" value={String(from)} items={KEY_ITEMS} onChange={(value) => setFrom(Number(value))} />
            <span className="quiet">to</span>
            <Select label="To key" value={String(to)} items={KEY_ITEMS} onChange={(value) => setTo(Number(value))} />
          </>
        ) : (
          <>
            <NumberField label="Semitones to move" value={semitones} min={-11} max={11} step={1} onChange={setSemitones} />
            <span className="number-unit">semitones</span>
          </>
        )}
        <span className="quiet">
          {shift === 0 ? 'no change' : `up ${shift} / down ${OCTAVE - shift} semitones`}
        </span>
      </div>
      {unknown.length > 0 && <p className="transpose-problem">Not chords, left out: {unknown.join(', ')}</p>}
      {moved.length > 0 && (
        <>
          <ul className="chips transpose-result" aria-label="Transposed chords">
            {moved.map((chord, index) => (
              <li key={index}>
                <button type="button" className="chip" onClick={() => auditionChord(chord)}>
                  {formatChord(chord)}
                </button>
              </li>
            ))}
          </ul>
          <div className="control-row">
            <button
              type="button"
              className="button"
              onClick={() => void navigator.clipboard?.writeText(moved.map((chord) => formatChord(chord)).join(' ')).catch(() => {})}
            >
              Copy
            </button>
            <button type="button" className="button" onClick={() => setText(moved.map((chord) => formatChord(chord)).join(' '))}>
              Keep these
            </button>
            {mode === 'key' && (
              <button
                type="button"
                className="button"
                onClick={() => session.set({ scale: { tonic: KEY_NOTES[to], type: scale?.type ?? MAJOR } })}
              >
                Work in {formatNote(KEY_NOTES[to])}
              </button>
            )}
          </div>
        </>
      )}
    </Section>
  )
}

function CapoSection() {
  const scale = useStore(session, (state) => state.scale)
  const [key, setKey] = useState(() => toChroma(harmonyScale(scale).tonic))
  const [quality, setQuality] = useState<'major' | 'minor'>(() => (scale && hasMinorThird(scale.type) ? 'minor' : 'major'))
  const [shapes, setShapes] = useState('G')
  const [fret, setFret] = useState(3)

  const minor = quality === 'minor'
  const keyNote = spellScale(key, minor ? MINOR : MAJOR).tonic
  const suffix = minor ? 'm' : ''
  const options = capoOptions(keyNote, minor)
  const shapeKeys = OPEN_SHAPE_KEYS[quality]
  const shapeNote = shapeKeys.find((note) => formatNote(note) === shapes) ?? shapeKeys[0]

  return (
    <Section label="Capo">
      <div className="control-row">
        <span className="quiet">To play in</span>
        <Select label="Key to play in" value={String(key)} items={KEY_ITEMS} onChange={(value) => setKey(Number(value))} />
        <Switch label="Key quality" value={quality} options={QUALITIES} onChange={setQuality} />
        <span className="number-unit">{quality}</span>
      </div>
      <table className="data-table capo-table">
        <thead>
          <tr>
            <th scope="col">Play shapes from</th>
            <th scope="col">Capo</th>
          </tr>
        </thead>
        <tbody>
          {options.map((option) => (
            <tr key={formatNote(option.shapes)}>
              <th scope="row">
                {formatNote(option.shapes)}
                {suffix}
              </th>
              <td>{option.fret === 0 ? 'none' : `fret ${option.fret}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="panel-subline">
        {formatNote(keyNote)}
        {suffix} with open shapes, capo no higher than fret {MAX_CAPO}.
      </p>
      <div className="control-row">
        <span className="quiet">Shapes from</span>
        <Select
          label="Shapes played"
          value={formatNote(shapeNote)}
          items={shapeKeys.map((note) => ({ value: formatNote(note), label: `${formatNote(note)}${suffix}` }))}
          onChange={setShapes}
        />
        <span className="quiet">capo</span>
        <NumberField label="Capo fret" value={fret} min={0} max={12} step={1} onChange={setFret} />
        <span className="quiet">
          sound in{' '}
          <span className="transpose-answer">
            {formatNote(soundingKey(shapeNote, fret, minor))}
            {suffix}
          </span>
        </span>
      </div>
    </Section>
  )
}

export function TransposePanel() {
  return (
    <Panel title="Transpose">
      <TransposeSection />
      <CapoSection />
    </Panel>
  )
}
