/**
 * The chord reference: a searchable dictionary of every chord type, and a
 * detailed view of one chord on a chosen root.
 *
 * Search accepts a full symbol ("F#m7b5/A"), a bare symbol ("maj7"), or words
 * from a name ("half diminished"); see search.ts. The detail shows the
 * chord's notes with their degrees, its formula and how it stacks up, its
 * inversions, its roman numeral in the working scale, and the major and
 * minor keys it belongs to. From there a chord can be played, marked on the
 * instruments, and a key containing it made the working scale.
 */

import { useState } from 'react'
import type { ReactNode } from 'react'
import { IconButton } from '../../components/controls.tsx'
import { Select } from '../../components/dropdown.tsx'
import { Empty, Panel, Section } from '../../components/Panel.tsx'
import { auditionChord, auditionNote } from '../../input/audition.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import {
  MAJOR,
  MINOR,
  OCTAVE,
  chordInversions,
  chordNotes,
  chordToRoman,
  findScales,
  formatChord,
  formatDegree,
  formatInterval,
  formatNote,
  formatRoman,
  formatScale,
  pitchClass,
  scaleNotes,
  spellInScale,
  stackedIntervals,
  toChroma,
  toNote,
} from '../../theory/index.ts'
import type { Chord, Note, Scale } from '../../theory/index.ts'
import { searchChords } from './search.ts'
import { chordSearch } from './state.ts'
import './chords.css'

/** Root names used when there is no scale to spell them by: the usual names for chord roots. */
const PLAIN_ROOTS = 'C Db D Eb E F F# G Ab A Bb B'.split(' ').map(toNote)

/** Names a root chroma: the way the working scale spells it, or its usual name. */
function rootName(chroma: number, scale: Scale | undefined): Note {
  return scale ? pitchClass(spellInScale(chroma + 5 * OCTAVE, scale)) : PLAIN_ROOTS[chroma]
}

/** Details of one chord. */
function ChordDetail({ chord, scale }: { readonly chord: Chord; readonly scale: Scale | undefined }) {
  const marked = useStore(session, (state) => state.chord)
  const isMarked = marked !== undefined && formatChord(marked) === formatChord(chord)

  const tones = chordNotes({ root: chord.root, type: chord.type })
  const symbol = formatChord(chord)
  const otherSymbols = chord.type.symbols.slice(1).map((other) => `${formatNote(chord.root)}${other}`)

  // Where the chord sits in the working scale, and which of its notes are not in it.
  const scaleChromas = scale && new Set(scaleNotes(scale).map(toChroma))
  const outside = scaleChromas ? tones.filter((tone) => !scaleChromas.has(toChroma(tone))) : []
  const keys = findScales(tones, [MAJOR, MINOR])

  return (
    <div className="chord-detail">
      <div className="chord-detail-head">
        <div>
          <p className="panel-headline">{symbol}</p>
          <p className="panel-subline">{chord.type.name}</p>
        </div>
        <div className="panel-controls">
          <IconButton icon="play" label={`Play ${symbol}`} onClick={() => auditionChord(chord)} />
          <IconButton
            icon="pin"
            label={isMarked ? 'Stop marking it on the instruments' : 'Mark it on the instruments'}
            pressed={isMarked}
            onClick={() => session.set({ chord: isMarked ? undefined : chord })}
          />
        </div>
      </div>

      <Section label="Notes">
        <ol className="note-cells">
          {tones.map((tone, index) => {
            const interval = chord.type.intervals[index]
            return (
              <li key={index}>
                <button
                  type="button"
                  className={index === 0 ? 'note-cell is-root' : 'note-cell'}
                  aria-label={`Play ${formatNote(tone)}, the ${formatDegree(interval)}`}
                  onClick={() => auditionNote(tone)}
                >
                  <span className="note-cell-name">{formatNote(tone)}</span>
                  <span className="note-cell-degree">{formatDegree(interval)}</span>
                  <span className="note-cell-detail">{formatInterval(interval)}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </Section>

      <dl className="facts">
        <dt>Formula</dt>
        <dd>{chord.type.intervals.map((interval) => formatDegree(interval)).join(' ')}</dd>
        <dt>Semitones</dt>
        <dd>{chord.type.intervals.map((interval) => interval.semitones).join(' ')}</dd>
        <dt>Stacked</dt>
        <dd>{stackedIntervals(chord.type).map(formatInterval).join(' + ')}</dd>
        {otherSymbols.length > 0 && (
          <>
            <dt>Also written</dt>
            <dd>{otherSymbols.join('  ')}</dd>
          </>
        )}
        <dt>Inversions</dt>
        <dd>
          {chordInversions(chord)
            .map((inversion) => formatChord(inversion))
            .join('  ')}
        </dd>
        {scale && (
          <>
            <dt>In {formatScale(scale)}</dt>
            <dd>
              <span className="numeral">{formatRoman(chordToRoman(chord, scale.tonic))}</span>{' '}
              {outside.length === 0
                ? 'every note is in the scale'
                : `outside the scale: ${outside.map((tone) => formatNote(tone)).join(' ')}`}
            </dd>
          </>
        )}
      </dl>

      <Section label="Major and minor keys containing it">
        {keys.length === 0 ? (
          <Empty>None: it has notes no major or minor scale holds together.</Empty>
        ) : (
          <ul className="chips">
            {keys.map((key) => {
              const name = formatScale(key)
              return (
                <li key={name}>
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={scale !== undefined && formatScale(scale) === name}
                    onClick={() => session.set({ scale: key })}
                  >
                    {name}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Section>
    </div>
  )
}

/**
 * The reference itself. `controls` go in its title bar; the dock uses that for
 * its collapse button.
 */
export function ChordReference({ controls }: { readonly controls?: ReactNode }) {
  const scale = useStore(session, (state) => state.scale)
  const query = useStore(chordSearch, (state) => state.query)
  const setQuery = (text: string) => chordSearch.set({ query: text })
  const [chosenRoot, setChosenRoot] = useState<number | undefined>(undefined)
  const [chosenType, setChosenType] = useState<string | undefined>(undefined)

  const search = searchChords(query)
  // The root: from the search text if it had one, else the one picked, else the scale's tonic, else C.
  const rootChroma = search.root ? toChroma(search.root) : chosenRoot ?? (scale ? toChroma(scale.tonic) : 0)
  const root = search.root ?? rootName(rootChroma, scale)
  const type = search.types.find((candidate) => candidate.name === chosenType) ?? search.types[0]
  const chord: Chord | undefined = type && { root, type, bass: search.bass }

  const rootItems = Array.from({ length: OCTAVE }, (_, chroma) => ({
    value: String(chroma),
    label: formatNote(rootName(chroma, scale)),
  }))

  return (
    <Panel title="Chords" controls={controls}>
      <div className="chord-search">
        <input
          className="text-input"
          type="search"
          aria-label="Search chords by name or symbol"
          placeholder="Search: Cm7b5, maj7, half diminished"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setChosenType(undefined)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setQuery('')
          }}
        />
        <Select
          label={search.root ? 'Root (from the search)' : 'Root'}
          value={String(rootChroma)}
          items={rootItems}
          disabled={search.root !== undefined}
          onChange={(value) => setChosenRoot(Number(value))}
        />
      </div>

      {search.types.length === 0 ? (
        <Empty>No chord matches “{query.trim()}”.</Empty>
      ) : (
        <div className="chord-reference">
          <ul className="chord-results" aria-label="Chord types">
            {search.types.map((candidate) => {
              const active = candidate === type
              const result = { root, type: candidate }
              return (
                <li key={candidate.name}>
                  <button
                    type="button"
                    className="chord-result"
                    aria-current={active}
                    onClick={() => {
                      setChosenType(candidate.name)
                      auditionChord(result)
                    }}
                  >
                    <span className="chord-result-symbol">{formatChord(result)}</span>
                    <span className="chord-result-name">{candidate.name}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          {chord && <ChordDetail chord={chord} scale={scale} />}
        </div>
      )}
    </Panel>
  )
}
