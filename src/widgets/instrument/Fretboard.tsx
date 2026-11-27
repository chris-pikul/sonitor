/**
 * The guitar neck: an SVG fretboard in the tuning from the settings. Every
 * place a note can be played is a spot that shows what the session says
 * about that note (see `useNoteLooks`) and plays it under the pointer.
 *
 * The same note appears in several places on a neck, and all of them light
 * up together. That is what makes it useful next to the piano: hold a chord
 * on one and see every place to find it on the other.
 */

import { useMemo } from 'react'
import { formatNote, pitchClass, toMidi } from '../../theory/index.ts'
import {
  DOUBLE_MARKED_FRETS,
  MARKED_FRETS,
  STRING_SPACING,
  fretboardHeight,
  layoutFretboard,
} from './fretboardLayout.ts'
import type { FretSpot } from './fretboardLayout.ts'
import { useGuitarTuning, useNoteLooks, usePointerNotes } from './hooks.ts'
import { useSize } from '../../lib/useSize.ts'

/** Radius of a note marker: it fills most of the space between strings. */
const MARKER_RADIUS = 9

/** Radius of the ring around chord tones, just outside the marker. */
const CHORD_RING_RADIUS = MARKER_RADIUS + 2

/** Size of the dots inlaid on marked frets. */
const INLAY_SIZE = 6

/** Baseline offset that centres small text on a marker. */
const TEXT_OFFSET = 3

export function Fretboard() {
  const [ref, size] = useSize<HTMLDivElement>()
  const tuning = useGuitarTuning()
  const { look, fillScale, showingDegrees } = useNoteLooks()
  const pointerHandlers = usePointerNotes()

  const board = useMemo(() => layoutFretboard(size.width, tuning.map(toMidi)), [size.width, tuning])
  const { fretXs, stringYs, boardBottom, frets } = board
  const middleY = boardBottom / 2

  /** Centre of the space before a fret wire, where its inlay and number go. */
  const fretCentre = (fret: number) => (fretXs[fret - 1] + fretXs[fret]) / 2

  const renderSpot = (spot: FretSpot) => {
    const it = look(spot.midi)
    const classes = ['spot']
    if (it.pressed) classes.push('is-pressed')
    if (it.selected) classes.push('is-selected')
    if (it.inScale) classes.push('is-scale')
    if (it.inScale === false) classes.push('is-out')
    if (it.tonic) classes.push('is-tonic')

    // A marker is drawn where there is something to say: the note is held or
    // picked, is part of the chord, is in the scale being shown, or names
    // are on. Outside the scale in fill mode the spot stays empty, as the
    // piano blanks those keys.
    const blank = fillScale && it.inScale === false
    const marked = it.pressed || it.selected || it.chordTone || it.inScale === true || (!blank && it.name !== undefined)

    // A held note always shows its name, so the guitar answers "where is that?".
    const text = it.pressed ? formatNote(pitchClass(it.note)) : it.degree ?? (blank ? undefined : it.name)
    // The tonic is a square, as on the piano; once degrees are on it reads "1" in an ordinary circle.
    const square = it.tonic && !showingDegrees

    return (
      <g key={`${spot.string}:${spot.fret}`} className={classes.join(' ')}>
        <rect
          className="spot-area"
          data-midi={spot.midi}
          x={spot.x}
          y={spot.y}
          width={spot.width}
          height={spot.height}
        />
        {it.chordTone && (
          <circle
            className={it.chordRoot ? 'spot-chord root' : 'spot-chord'}
            cx={spot.cx}
            cy={spot.cy}
            r={CHORD_RING_RADIUS}
          />
        )}
        {marked &&
          (square ? (
            <rect
              className="spot-marker"
              x={spot.cx - MARKER_RADIUS}
              y={spot.cy - MARKER_RADIUS}
              width={2 * MARKER_RADIUS}
              height={2 * MARKER_RADIUS}
            />
          ) : (
            <circle className="spot-marker" cx={spot.cx} cy={spot.cy} r={MARKER_RADIUS} />
          ))}
        {marked && text && (
          <text className="spot-text" x={spot.cx} y={spot.cy + TEXT_OFFSET}>
            {text}
          </text>
        )}
      </g>
    )
  }

  return (
    <div className="fretboard" ref={ref} style={{ height: fretboardHeight(tuning.length) }}>
      <svg
        role="group"
        aria-label="Guitar neck"
        width={size.width}
        height={board.height}
        className={fillScale ? 'fill-scale' : undefined}
        {...pointerHandlers}
      >
        {/* Inlays: one dot on most marked frets, two on the octaves. */}
        {MARKED_FRETS.filter((fret) => fret <= frets).map((fret) =>
          (DOUBLE_MARKED_FRETS.includes(fret) ? [boardBottom / 4, (boardBottom * 3) / 4] : [middleY]).map((y) => (
            <rect
              key={`${fret}:${y}`}
              className="inlay"
              x={fretCentre(fret) - INLAY_SIZE / 2}
              y={y - INLAY_SIZE / 2}
              width={INLAY_SIZE}
              height={INLAY_SIZE}
            />
          )),
        )}

        {/* Fret wires after the nut, and the nut itself as a heavy bar. */}
        {fretXs.slice(1).map((x, index) => (
          <line key={index} className="fret" x1={x} y1={0} x2={x} y2={boardBottom} />
        ))}
        <line className="nut" x1={fretXs[0]} y1={0} x2={fretXs[0]} y2={boardBottom} />

        {/* Strings: the lower half drawn heavier, like wound strings. */}
        {stringYs.map((y, string) => (
          <line
            key={string}
            className={string < tuning.length / 2 ? 'string wound' : 'string'}
            x1={0}
            y1={y}
            x2={board.width}
            y2={y}
          />
        ))}

        {/* Open string names in the open column, under any marker drawn there. */}
        {tuning.map((open, string) => (
          <text key={string} className="open-name" x={fretXs[0] / 2} y={stringYs[string] + TEXT_OFFSET}>
            {formatNote(pitchClass(open))}
          </text>
        ))}

        {board.spots.map(renderSpot)}

        {/* Fret numbers under the marked frets. */}
        {MARKED_FRETS.filter((fret) => fret <= frets).map((fret) => (
          <text key={fret} className="fret-number" x={fretCentre(fret)} y={boardBottom + STRING_SPACING / 2}>
            {fret}
          </text>
        ))}
      </svg>
    </div>
  )
}
