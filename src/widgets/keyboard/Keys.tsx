/**
 * The piano keys: an SVG that draws the keyboard, shows what the session says
 * about each key (held, picked, in or out of the scale, part of the chord),
 * and turns pointer input into notes.
 */

import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { midiToKeyLabel } from '../../input/computerKeyboard.ts'
import { noteOff, noteOn } from '../../input/player.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import { settings } from '../../state/settings.ts'
import {
  OCTAVE,
  chordNotes,
  chromaMask,
  formatDegree,
  formatNote,
  pitchClass,
  scaleNotes,
  spellInScale,
  toChroma,
} from '../../theory/index.ts'
import type { Note } from '../../theory/index.ts'
import { layoutKeys } from './layout.ts'
import type { KeyShape } from './layout.ts'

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

/**
 * How far the in-scale outline sits inside the key's edge: clear of the 1px
 * gap between keys, plus half its own 2px stroke (a stroke straddles its path).
 */
const OUTLINE_INSET = 2

/** Width and height of the scale and chord markers. */
const MARKER_SIZE = 8

/** Tracks the pixel size of an element so the SVG can be drawn at 1:1. */
function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width, height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}

/** True when the 12-bit pitch class mask contains this MIDI note. */
function inMask(mask: number, midi: number): boolean {
  return (mask & (1 << (midi % OCTAVE))) !== 0
}

function maskOf(notes: readonly Note[]): number {
  return chromaMask(notes.map(toChroma))
}

/** The key under a point on screen, if it is one of this keyboard's keys. */
function keyAt(svg: SVGSVGElement, x: number, y: number): number | undefined {
  const element = document.elementFromPoint(x, y)
  if (!(element instanceof SVGElement) || !svg.contains(element)) return undefined
  const midi = element.dataset.midi
  return midi === undefined ? undefined : Number(midi)
}

export function Keys() {
  const [ref, size] = useSize<HTMLDivElement>()
  const octave = useStore(settings, (state) => state.octave)
  const labels = useStore(settings, (state) => state.labels)
  const showDegrees = useStore(settings, (state) => state.degrees)
  const scaleDisplay = useStore(settings, (state) => state.scaleDisplay)
  const computerKeys = useStore(settings, (state) => state.computerKeys)
  const held = useStore(session, (state) => state.held)
  const scale = useStore(session, (state) => state.scale)
  const chord = useStore(session, (state) => state.chord)
  const selecting = useStore(session, (state) => state.selecting)
  const selection = useStore(session, (state) => state.selection)

  const keys = useMemo(() => layoutKeys(size.width, size.height, octave), [size, octave])

  // While notes are being picked, the scale's dimming, tonic marker, and
  // degrees are suspended: the user is trying to work out the scale, and an
  // old one on the keys would only mislead. The scale display setting can
  // also switch all of it off. Note names still follow `scale` either way.
  const shownScale = selecting || scaleDisplay === 'off' ? undefined : scale
  // The setting picks one of two ways to show the scale: mark what is in it,
  // or dim what is not.
  const outlineScale = scaleDisplay === 'outline'

  // Pitch class masks for everything the session wants pointed out. With no
  // scale shown every note counts as in the scale, so nothing is dimmed.
  const scaleMask = useMemo(() => (shownScale ? maskOf(scaleNotes(shownScale)) : undefined), [shownScale])
  const chordMask = useMemo(() => (chord ? maskOf(chordNotes(chord)) : 0), [chord])
  const tonic = shownScale && toChroma(shownScale.tonic)

  // Scale degree label for each pitch class in the scale ("1", "b3", "#4").
  const degrees = useMemo(() => {
    const byChroma = new Map<number, string>()
    if (shownScale && showDegrees) {
      const start = toChroma(shownScale.tonic)
      for (const interval of shownScale.type.intervals) {
        byChroma.set((start + interval.semitones) % OCTAVE, formatDegree(interval))
      }
    }
    return byChroma
  }, [shownScale, showDegrees])
  const root = chord && toChroma(chord.root)
  const pressed = useMemo(() => new Set(held), [held])
  // Picked notes only show while a tool is collecting them.
  const selectedMask = useMemo(() => (selecting ? chromaMask(selection) : 0), [selecting, selection])

  /**
   * The note each active pointer is on. A pointer that has slid off the keys
   * stays in the map with `undefined` so it can slide back on (a glissando).
   */
  const pointers = useRef(new Map<number, number | undefined>())

  /** Moves a pointer to a new key (or to none), releasing the old note and pressing the new. */
  const movePointer = (pointerId: number, midi: number | undefined) => {
    const source = `pointer:${pointerId}`
    const previous = pointers.current.get(pointerId)
    if (previous === midi) return
    if (previous !== undefined) noteOff(previous, source)
    if (midi !== undefined) noteOn(midi, source)
    pointers.current.set(pointerId, midi)
  }

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return // left button only
    // Capturing keeps move and up events coming even if the pointer leaves the keyboard.
    event.currentTarget.setPointerCapture(event.pointerId)
    movePointer(event.pointerId, keyAt(event.currentTarget, event.clientX, event.clientY))
  }

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(event.pointerId)) return // hovering, not pressing
    movePointer(event.pointerId, keyAt(event.currentTarget, event.clientX, event.clientY))
  }

  const onPointerEnd = (event: PointerEvent<SVGSVGElement>) => {
    movePointer(event.pointerId, undefined)
    pointers.current.delete(event.pointerId)
  }

  const renderKey = (key: KeyShape) => {
    const { midi, black, x, width, height } = key
    const chroma = midi % OCTAVE
    const centre = x + width / 2

    const classes = ['key', black ? 'black' : 'white']
    if (pressed.has(midi)) classes.push('is-pressed')
    if (inMask(selectedMask, midi)) classes.push('is-selected')
    const inScale = scaleMask !== undefined && inMask(scaleMask, midi)
    if (scaleMask !== undefined && !inScale && !outlineScale) classes.push('is-out')

    // C keys always carry their octave as a landmark; other names are optional.
    const note = spellInScale(midi, scale)
    const label = chroma === 0 ? formatNote(note) : labels ? formatNote(pitchClass(note)) : undefined
    const hint = computerKeys ? midiToKeyLabel(midi, octave) : undefined
    const chordTone = inMask(chordMask, midi)
    // A chord dot uses the same spot on the key, and wins it.
    const degree = chordTone ? undefined : degrees.get(chroma)

    return (
      <g key={midi} className={classes.join(' ')}>
        <rect className="key-body" data-midi={midi} x={x} y={0} width={width} height={height} />
        {/* In outline mode a coloured frame just inside the key marks it as in the scale. */}
        {inScale && outlineScale && (
          <rect
            className="key-outline"
            x={x + OUTLINE_INSET}
            y={OUTLINE_INSET}
            width={width - 2 * OUTLINE_INSET}
            height={height - 2 * OUTLINE_INSET}
          />
        )}
        {/* A square marks the tonic of the scale, unless degrees are shown: then it reads "1". */}
        {chroma === tonic && !showDegrees && (
          <rect
            className="key-marker tonic"
            x={centre - MARKER_SIZE / 2}
            y={height - MARKER_CENTRE - MARKER_SIZE / 2}
            width={MARKER_SIZE}
            height={MARKER_SIZE}
          />
        )}
        {/* A dot marks each chord tone, drawn larger on the chord's root. */}
        {degree && (
          <text className="key-degree" x={centre} y={height - DEGREE_BASELINE}>
            {degree}
          </text>
        )}
        {chordTone && (
          <circle
            className={chroma === root ? 'key-marker chord root' : 'key-marker chord'}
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
      <svg
        role="group"
        aria-label="Piano keys"
        width={size.width}
        height={size.height}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onContextMenu={(event) => event.preventDefault()} // long press on touch screens
      >
        {keys.map(renderKey)}
      </svg>
    </div>
  )
}
