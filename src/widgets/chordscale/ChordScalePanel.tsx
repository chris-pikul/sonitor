/**
 * The chord-scale finder: which scales fit over a chord, for soloing,
 * writing melodies over it, or voicing it with tensions.
 *
 * Each scale on the chord's root that contains the chord is listed, best
 * first (see `chordScales` in theory/chordscale.ts), with its notes marked:
 * chord tones bright, tensions plain, avoid notes (a half step above a chord
 * tone, which clash when held) in the caution colour. Play a scale to hear
 * it, or make it the working scale so the instruments show it.
 *
 * The chord is typed, or follows the chord marked on the instruments.
 */

import { useState } from 'react'
import { IconButton, Toggle } from '../../components/controls.tsx'
import { Empty, Panel } from '../../components/Panel.tsx'
import { auditionChord, auditionSequence } from '../../input/audition.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import {
  OCTAVE,
  chordNotes,
  chordScales,
  formatChord,
  formatNote,
  formatScale,
  formatTensions,
  scaleNotes,
  toChroma,
  toMidi,
} from '../../theory/index.ts'
import type { Chord, ChordScale, Note } from '../../theory/index.ts'
import { ChordField } from '../chords/ChordField.tsx'
import { useChordChoice } from '../chords/useChordChoice.ts'
import './chordscale.css'

/** How many scales show before "Show all". */
const SHORT_LIST = 6

/** Milliseconds between notes when a scale is played. */
const STEP_MS = 220

/** The scale up an octave from its tonic in octave 4, as MIDI numbers. */
function scaleMelody(notes: readonly Note[]): number[] {
  const start = toMidi({ ...notes[0], octave: 4 })
  const midis = notes.map((note) => {
    let midi = toMidi({ ...note, octave: 4 })
    while (midi < start) midi += OCTAVE
    return midi
  })
  return [...midis, start + OCTAVE]
}

function ScaleRow({
  entry,
  chord,
  chordChromas,
}: {
  readonly entry: ChordScale
  readonly chord: Chord
  readonly chordChromas: ReadonlySet<number>
}) {
  const current = useStore(session, (state) => state.scale)
  // Chord tones spelled the way the chord spells them (B, not the altered scale's Cb).
  const chordSpelling = new Map(chordNotes(chord).map((note) => [toChroma(note), note]))
  const notes = scaleNotes(entry.scale).map((note) => chordSpelling.get(toChroma(note)) ?? note)
  const avoid = new Set(entry.avoid.map((interval) => (toChroma(entry.scale.tonic) + interval.semitones) % OCTAVE))
  const name = formatScale(entry.scale)
  const isCurrent = current !== undefined && formatScale(current) === name

  return (
    <li className="chordscale-row">
      <div className="chordscale-head">
        <span className="chordscale-name">{name}</span>
        <IconButton icon="play" label={`Play ${name}`} onClick={() => auditionSequence(scaleMelody(notes), STEP_MS)} />
        <button
          type="button"
          className="chip"
          aria-pressed={isCurrent}
          onClick={() => session.set({ scale: isCurrent ? undefined : entry.scale })}
        >
          {isCurrent ? 'Working scale' : 'Use'}
        </button>
      </div>
      <ol className="chordscale-notes" aria-label="Notes">
        {notes.map((note, index) => {
          const chroma = toChroma(note)
          const role = chordChromas.has(chroma) ? 'is-chord' : avoid.has(chroma) ? 'is-avoid' : 'is-tension'
          return (
            <li key={index} className={role}>
              {formatNote(note)}
            </li>
          )
        })}
      </ol>
      <p className="chordscale-detail">
        {entry.tensions.length > 0 && <span>Tensions {formatTensions(entry.tensions, chord)}</span>}
        {entry.avoid.length > 0 && <span className="is-avoid">Avoid {formatTensions(entry.avoid, chord)}</span>}
      </p>
    </li>
  )
}

export function ChordScalePanel() {
  const choice = useChordChoice('G7')
  const [showAll, setShowAll] = useState(false)
  const { chord } = choice

  const results = chordScales(chord)
  const shown = showAll ? results : results.slice(0, SHORT_LIST)
  const chordChromas = new Set(
    chord.type.intervals.map((interval) => (toChroma(chord.root) + interval.semitones) % OCTAVE),
  )

  return (
    <Panel
      title="Chord-scale"
      controls={<IconButton icon="play" label={`Play ${formatChord(chord)}`} onClick={() => auditionChord(chord)} />}
    >
      <ChordField choice={choice} label="Chord to find scales for" />
      <p className="panel-headline">{formatChord(chord)}</p>
      <p className="chordscale-legend">
        <span className="is-chord">chord tone</span>
        <span className="is-tension">tension</span>
        <span className="is-avoid">avoid note</span>
      </p>
      {results.length === 0 ? (
        <Empty>No scale in the library holds every note of this chord.</Empty>
      ) : (
        <>
          <ul className="chordscale-list">
            {shown.map((entry) => (
              <ScaleRow key={formatScale(entry.scale)} entry={entry} chord={chord} chordChromas={chordChromas} />
            ))}
          </ul>
          {results.length > SHORT_LIST && (
            <Toggle pressed={showAll} onChange={setShowAll}>
              {showAll ? 'Show fewer' : `Show all ${results.length}`}
            </Toggle>
          )}
        </>
      )}
    </Panel>
  )
}
