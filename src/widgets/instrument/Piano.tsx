/**
 * The piano keys: an SVG keyboard that shows what the session says about each
 * key (see `useNoteLooks`) and plays the keys under the pointer.
 */

import { useMemo } from 'react'
import { midiToKeyLabel } from '../../input/computerKeyboard.ts'
import { useStore } from '../../lib/store.ts'
import { settings } from '../../state/settings.ts'
import { OCTAVE, formatNote } from '../../theory/index.ts'
import { useNoteLooks, usePointerNotes } from './hooks.ts'
import { useSize } from '../../lib/useSize.ts'
import { layoutKeys } from './pianoLayout.ts'
import type { KeyShape } from './pianoLayout.ts'

/**
 * Distances in pixels from the bottom of a key up to each thing drawn on it
 * (on the 8px grid). On a white key all three must fit in the strip below the
 * black keys, which is 51px tall at the smallest keyboard height.
 */
const LABEL_BASELINE = 8
const HINT_BASELINE = 24
const MARKER_CENTRE = 40

/** Baseline of the scale degree, which takes the marker's place: text of this size is centred on the same line. */
const DEGREE_BASELINE = MARKER_CENTRE - 4

/** Width and height of the scale and chord markers. */
const MARKER_SIZE = 8

export function Piano() {
  const [ref, size] = useSize<HTMLDivElement>()
  const octave = useStore(settings, (state) => state.octave)
  const computerKeys = useStore(settings, (state) => state.computerKeys)
  const { look, fillScale, showingDegrees } = useNoteLooks()
  const pointerHandlers = usePointerNotes()

  const keys = useMemo(() => layoutKeys(size.width, size.height, octave), [size, octave])

  const renderKey = (key: KeyShape) => {
    const { midi, black, x, width, height } = key
    const centre = x + width / 2
    const it = look(midi)

    const classes = ['key', black ? 'black' : 'white']
    if (it.pressed) classes.push('is-pressed')
    if (it.selected) classes.push('is-selected')
    // A scale is shown one of two ways: colour what is in it and blank the
    // rest, or leave what is in it alone and dim the rest.
    if (it.inScale !== undefined) {
      if (fillScale) classes.push(it.inScale ? 'is-lit' : 'is-unlit')
      else if (!it.inScale) classes.push('is-out')
    }

    // C keys always carry their octave as a landmark; other names are optional.
    const label = midi % OCTAVE === 0 ? formatNote(it.note) : it.name
    const hint = computerKeys ? midiToKeyLabel(midi, octave) : undefined
    // A chord dot uses the same spot on the key as the degree, and wins it.
    const degree = it.chordTone ? undefined : it.degree

    return (
      <g key={midi} className={classes.join(' ')}>
        <rect className="key-body" data-midi={midi} x={x} y={0} width={width} height={height} />
        {/* A square marks the tonic of the scale, unless degrees are shown: then it reads "1". */}
        {it.tonic && !showingDegrees && (
          <rect
            className="key-marker tonic"
            x={centre - MARKER_SIZE / 2}
            y={height - MARKER_CENTRE - MARKER_SIZE / 2}
            width={MARKER_SIZE}
            height={MARKER_SIZE}
          />
        )}
        {degree && (
          <text className="key-degree" x={centre} y={height - DEGREE_BASELINE}>
            {degree}
          </text>
        )}
        {/* A dot marks each chord tone, drawn larger on the chord's root. */}
        {it.chordTone && (
          <circle
            className={it.chordRoot ? 'key-marker chord root' : 'key-marker chord'}
            cx={centre}
            cy={height - MARKER_CENTRE}
            r={MARKER_SIZE / 2}
          />
        )}
        {hint && (
          <text className="key-hint" x={centre} y={height - HINT_BASELINE}>
            {hint}
          </text>
        )}
        {label && (
          <text className="key-label" x={centre} y={height - LABEL_BASELINE}>
            {label}
          </text>
        )}
      </g>
    )
  }

  return (
    <div className="keys" ref={ref}>
      <svg role="group" aria-label="Piano keys" width={size.width} height={size.height} {...pointerHandlers}>
        {keys.map(renderKey)}
      </svg>
    </div>
  )
}
