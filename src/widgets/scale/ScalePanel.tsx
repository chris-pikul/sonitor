/**
 * The scale panel: everything about the selected scale. Its notes with their
 * degrees and intervals, the step pattern, key signature, the other scales
 * that share its notes, and the chords built on each degree with their roman
 * numerals.
 *
 * It is connected both ways: it reads the scale from the session, and
 * clicking a chord plays it and marks it on the instruments (by setting the
 * session's chord); clicking a related scale makes it the working scale.
 */

import { useState } from 'react'
import { Toggle } from '../../components/controls.tsx'
import { Empty, Panel, Section } from '../../components/Panel.tsx'
import { auditionChord, auditionNote } from '../../input/audition.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import {
  chordNotes,
  chordToRoman,
  diatonicChords,
  formatChord,
  formatDegree,
  formatInterval,
  formatKeySignature,
  formatNote,
  formatRoman,
  formatScale,
  keySignature,
  scaleModes,
  scaleNotes,
  scaleSteps,
} from '../../theory/index.ts'
import type { Chord, Scale } from '../../theory/index.ts'
import './scale.css'

/** How many notes to stack on each degree: triads, sevenths, or ninths. */
const CHORD_SIZES = [
  { size: 3, label: 'Triads' },
  { size: 4, label: 'Sevenths' },
  { size: 5, label: 'Ninths' },
]

/** Building chords by taking every other note only makes stacks of thirds in seven-note scales. */
const HEPTATONIC = 7

/** Steps written the usual way: H for a half step, W for a whole step, and so on. */
const STEP_NAMES: Record<number, string> = { 1: 'H', 2: 'W', 3: 'W+H', 4: 'WW' }

/** Key signatures only mean something for the major scale and its modes. */
const SIGNATURE_FAMILY = 'Diatonic modes'

/** Whether a chord is the one currently marked on the instruments. */
function useIsMarked() {
  const marked = useStore(session, (state) => state.chord)
  const markedName = marked && formatChord(marked)
  return (chord: Chord) => formatChord(chord) === markedName
}

/** Plays a chord, and marks it on the instruments, or unmarks it if it already was. */
function toggleChord(chord: Chord, marked: boolean): void {
  session.set({ chord: marked ? undefined : chord })
  if (!marked) auditionChord(chord)
}

function ScaleNotes({ scale }: { readonly scale: Scale }) {
  const notes = scaleNotes(scale)
  return (
    <ol className="note-cells">
      {notes.map((note, index) => {
        const interval = scale.type.intervals[index]
        return (
          <li key={index}>
            <button
              type="button"
              className={index === 0 ? 'note-cell is-root' : 'note-cell'}
              aria-label={`Play ${formatNote(note)}, degree ${formatDegree(interval)}`}
              onClick={() => auditionNote(note)}
            >
              <span className="note-cell-name">{formatNote(note)}</span>
              <span className="note-cell-degree">{formatDegree(interval)}</span>
              <span className="note-cell-detail">{formatInterval(interval)}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function ScaleChords({ scale }: { readonly scale: Scale }) {
  const [size, setSize] = useState(3)
  const isMarked = useIsMarked()

  if (scale.type.intervals.length !== HEPTATONIC) {
    return (
      <Section label="Chords">
        <Empty>Chords are built by stacking every other note, which needs a seven-note scale.</Empty>
      </Section>
    )
  }

  const chords = diatonicChords(scale, size)
  return (
    <Section label="Chords">
      <div className="chord-sizes" role="group" aria-label="Chord size">
        {CHORD_SIZES.map((option) => (
          <Toggle key={option.size} pressed={size === option.size} onChange={() => setSize(option.size)}>
            {option.label}
          </Toggle>
        ))}
      </div>
      <table className="chord-table">
        <thead>
          <tr>
            <th scope="col">Degree</th>
            <th scope="col">Chord</th>
            <th scope="col">Name</th>
            <th scope="col">Notes</th>
          </tr>
        </thead>
        <tbody>
          {chords.map((chord, degree) => {
            if (!chord) {
              // No chord in the dictionary has these notes; say so rather than skip the row.
              return (
                <tr key={degree} className="is-unnamed">
                  <td colSpan={4}>Degree {degree + 1}: no named chord</td>
                </tr>
              )
            }
            const marked = isMarked(chord)
            return (
              <tr
                key={degree}
                className={marked ? 'is-marked' : undefined}
                tabIndex={0}
                aria-selected={marked}
                onClick={() => toggleChord(chord, marked)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    toggleChord(chord, marked)
                  }
                }}
              >
                <td>
                  <span className="numeral">{formatRoman(chordToRoman(chord, scale.tonic))}</span>
                </td>
                <td className="chord-symbol">{formatChord(chord)}</td>
                <td className="chord-name">{chord.type.name}</td>
                <td className="chord-notes">
                  {chordNotes(chord)
                    .map((note) => formatNote(note))
                    .join(' ')}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="panel-subline">Click a chord to hear it and mark it on the instruments.</p>
    </Section>
  )
}

export function ScalePanel() {
  const scale = useStore(session, (state) => state.scale)

  if (!scale) {
    return (
      <Panel title="Scale">
        <Empty>No scale selected. Choose one in the header, or work it out from notes with Find key.</Empty>
      </Panel>
    )
  }

  const steps = scaleSteps(scale.type)
    .map((step) => STEP_NAMES[step] ?? `${step}`)
    .join(' ')
  const name = formatScale(scale)
  const relatives = scaleModes(scale).slice(1)

  return (
    <Panel title="Scale">
      <div>
        <p className="panel-headline">{name}</p>
        <p className="panel-subline">{scale.type.family}</p>
      </div>

      <Section label="Notes">
        <ScaleNotes scale={scale} />
      </Section>

      <dl className="facts">
        <dt>Steps</dt>
        <dd>{steps}</dd>
        {scale.type.family === SIGNATURE_FAMILY && (
          <>
            <dt>Key signature</dt>
            <dd>{formatKeySignature(keySignature(scale))}</dd>
          </>
        )}
        {scale.type.aliases.length > 0 && (
          <>
            <dt>Also called</dt>
            <dd>{scale.type.aliases.join(', ')}</dd>
          </>
        )}
      </dl>

      {relatives.length > 0 && (
        <Section label="Same notes as">
          <ul className="chips">
            {relatives.map((relative) => (
              <li key={formatScale(relative)}>
                <button type="button" className="chip" onClick={() => session.set({ scale: relative })}>
                  {formatScale(relative)}
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <ScaleChords scale={scale} />
    </Panel>
  )
}
