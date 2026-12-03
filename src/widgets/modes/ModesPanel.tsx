/**
 * The mode explorer: the modes of the working scale's family, from the
 * brightest to the darkest, and the one degree that changes between each
 * pair of neighbours.
 *
 * "Same tonic" puts every mode on the working tonic (C lydian, C ionian, C
 * mixolydian...), which is how the change in colour is heard; "Same notes"
 * shows the relative modes that share the scale's notes (C ionian, D dorian,
 * E phrygian...). Play a mode to hear it, or make it the working scale.
 *
 * Works for any seven-note scale (the melodic and harmonic minor families
 * too); with no seven-note scale selected it uses C major.
 */

import { useState } from 'react'
import { IconButton, Switch } from '../../components/controls.tsx'
import { Panel } from '../../components/Panel.tsx'
import { auditionSequence } from '../../input/audition.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import {
  MAJOR,
  OCTAVE,
  brightness,
  degreeChanges,
  formatDegree,
  formatDegreeChanges,
  formatNote,
  formatScale,
  modesByBrightness,
  scaleNotes,
  toMidi,
  toNote,
} from '../../theory/index.ts'
import type { Scale } from '../../theory/index.ts'
import './modes.css'

type View = 'parallel' | 'relative'

const VIEWS = [
  { value: 'parallel' as const, label: 'Same tonic' },
  { value: 'relative' as const, label: 'Same notes' },
]

const STEP_MS = 220

/** The working scale if it has seven notes, else C major. */
function parentScale(scale: Scale | undefined): Scale {
  return scale && scale.type.intervals.length === 7 ? scale : { tonic: toNote('C'), type: MAJOR }
}

/** A mode played up an octave from its tonic in octave 4. */
function melody(scale: Scale): number[] {
  const notes = scaleNotes(scale)
  const start = toMidi({ ...notes[0], octave: 4 })
  const midis = notes.map((note) => {
    let midi = toMidi({ ...note, octave: 4 })
    while (midi < start) midi += OCTAVE
    return midi
  })
  return [...midis, start + OCTAVE]
}

export function ModesPanel() {
  const selected = useStore(session, (state) => state.scale)
  const [view, setView] = useState<View>('parallel')

  const parent = parentScale(selected)
  const relative = modesByBrightness(parent)
  const modes = view === 'parallel' ? relative.map((mode) => ({ tonic: parent.tonic, type: mode.type })) : relative
  const top = brightness(modes[0].type)
  const bottom = brightness(modes[modes.length - 1].type)

  return (
    <Panel title="Modes">
      <div className="control-row">
        <span className="quiet">Modes of {formatScale(parent)}</span>
        <Switch label="Show the modes on" value={view} options={VIEWS} onChange={setView} />
        <span className="number-unit">{view === 'parallel' ? 'same tonic' : 'same notes'}</span>
      </div>
      <ol className="modes-list">
        {modes.map((mode, index) => {
          const name = formatScale(mode)
          const isCurrent = selected !== undefined && formatScale(selected) === name
          const changes = index > 0 ? degreeChanges(modes[index - 1].type, mode.type) : []
          const changed = new Set(changes.map((change) => change.degree - 1))
          // A bar from full (brightest) to short (darkest).
          const level = top === bottom ? 1 : (brightness(mode.type) - bottom) / (top - bottom)
          return (
            <li key={name} className="modes-row">
              {index > 0 && <p className="modes-change">{formatDegreeChanges(changes)}</p>}
              <div className="modes-head">
                <span className="modes-meter" aria-hidden="true">
                  <span style={{ width: `${Math.round(level * 100)}%` }} />
                </span>
                <span className="modes-name">{name}</span>
                <IconButton icon="play" label={`Play ${name}`} onClick={() => auditionSequence(melody(mode), STEP_MS)} />
                <button
                  type="button"
                  className="chip"
                  aria-pressed={isCurrent}
                  onClick={() => session.set({ scale: mode })}
                >
                  {isCurrent ? 'Working scale' : 'Use'}
                </button>
              </div>
              <ol className="modes-degrees" aria-label="Degrees">
                {mode.type.intervals.map((interval, degree) => (
                  <li key={degree} className={changed.has(degree) ? 'is-changed' : undefined}>
                    <span className="modes-degree">{formatDegree(interval)}</span>
                    <span className="modes-note">{formatNote(scaleNotes(mode)[degree])}</span>
                  </li>
                ))}
              </ol>
            </li>
          )
        })}
      </ol>
      <p className="panel-subline">Brightest at the top. Each step down lowers one degree, marked.</p>
    </Panel>
  )
}
