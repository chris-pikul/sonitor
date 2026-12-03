/**
 * Guitar chord shapes: playable fingerings of any chord in the guitar tuning
 * the instrument panel uses (custom tunings included), as chord boxes.
 *
 * Shapes come from `chordShapes` in theory/fingering.ts, easiest first.
 * Click one to hear it strummed and to mark its chord on the instruments, so
 * the neck shows where its notes are. "Up the neck" adds shapes higher than
 * the first five frets.
 */

import { IconButton, Toggle } from '../../components/controls.tsx'
import { Empty, Panel } from '../../components/Panel.tsx'
import { auditionChord, auditionSequence } from '../../input/audition.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import { settings } from '../../state/settings.ts'
import { chordShapes, formatChord, formatShape, formatTuningName } from '../../theory/index.ts'
import { ChordField } from '../chords/ChordField.tsx'
import { useChordChoice } from '../chords/useChordChoice.ts'
import { useGuitarTuning } from '../instrument/hooks.ts'
import { ChordDiagram } from './ChordDiagram.tsx'
import './shapes.css'

/** Milliseconds between strings in a strum. */
const STRUM_MS = 35

export function ShapesPanel() {
  const choice = useChordChoice('C')
  const tuning = useGuitarTuning()
  const upTheNeck = useStore(settings, (state) => state.shapesUpTheNeck)
  const { chord } = choice
  const symbol = formatChord(chord)

  const shapes = chordShapes(chord, tuning, { maxFret: upTheNeck ? 12 : 1, limit: upTheNeck ? 12 : 6 })

  return (
    <Panel
      title="Chord shapes"
      controls={<IconButton icon="play" label={`Play ${symbol}`} onClick={() => auditionChord(chord)} />}
    >
      <ChordField choice={choice} label="Chord to find shapes for" />
      <div className="control-row">
        <p className="panel-headline shapes-symbol">{symbol}</p>
        <span className="quiet">in {formatTuningName(tuning)}</span>
        <Toggle
          pressed={upTheNeck}
          onChange={(value) => settings.set({ shapesUpTheNeck: value })}
          description="Include shapes higher up the neck, not just the first position"
        >
          Up the neck
        </Toggle>
      </div>
      {shapes.length === 0 ? (
        <Empty>No playable shape found for {symbol} in this tuning{upTheNeck ? '' : ' near the nut; try Up the neck'}.</Empty>
      ) : (
        <ul className="shapes-grid">
          {shapes.map((shape) => {
            const tab = formatShape(shape)
            return (
              <li key={tab}>
                <button
                  type="button"
                  className="shape-card"
                  aria-label={`${symbol} shape ${tab}. Play it`}
                  onClick={() => {
                    auditionSequence(shape.midis, STRUM_MS, true)
                    session.set({ chord })
                  }}
                >
                  <ChordDiagram shape={shape} label={`${symbol}: ${tab}`} />
                  <span className="shape-tab">{tab}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <p className="panel-subline">Lowest string at the left. Click a shape to hear it and see it on the neck.</p>
    </Panel>
  )
}
