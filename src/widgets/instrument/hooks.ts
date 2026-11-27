/**
 * What the piano and the guitar have in common: how each note is to be shown
 * (held, picked, in or out of the scale, part of the chord, its name or
 * degree), and how pointers on the drawing turn into notes. Both views use
 * these, so they always show the same thing the same way and play alike.
 */

import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import { noteOff, noteOn } from '../../input/player.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import { settings } from '../../state/settings.ts'
import {
  OCTAVE,
  STANDARD_GUITAR_TUNING,
  chordNotes,
  chromaMask,
  formatDegree,
  formatNote,
  parseGuitarTuning,
  pitchClass,
  scaleNotes,
  spellInScale,
  toChroma,
  toGuitarTuning,
} from '../../theory/index.ts'
import type { Note } from '../../theory/index.ts'

/** Tracks the pixel size of an element so an SVG inside it can be drawn at 1:1. */
export function useSize<T extends HTMLElement>() {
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

/** The guitar tuning in the settings, or standard tuning if the saved text is not a valid tuning. */
export function useGuitarTuning() {
  const text = useStore(settings, (state) => state.guitarTuning)
  return useMemo(() => parseGuitarTuning(text) ?? toGuitarTuning(STANDARD_GUITAR_TUNING), [text])
}

/** True when a 12-bit pitch class mask contains this MIDI note. */
function inMask(mask: number, midi: number): boolean {
  return (mask & (1 << midi % OCTAVE)) !== 0
}

function maskOf(notes: readonly Note[]): number {
  return chromaMask(notes.map(toChroma))
}

/** Everything a view needs to know to draw one note. */
export interface NoteLook {
  /** The note as it should be named here, spelled by the selected scale. */
  readonly note: Note
  /** Held down right now, by any input. */
  readonly pressed: boolean
  /** Picked in selecting mode (the key finder). */
  readonly selected: boolean
  /**
   * Whether it is in the scale being shown: `undefined` when no scale is
   * shown (nothing should be marked or dimmed), otherwise true or false.
   */
  readonly inScale: boolean | undefined
  /** The scale's tonic, while a scale is shown. */
  readonly tonic: boolean
  /** One of the highlighted chord's notes, and whether it is the chord's root. */
  readonly chordTone: boolean
  readonly chordRoot: boolean
  /** Its scale degree ("b3") when degrees are switched on and it is in the shown scale. */
  readonly degree: string | undefined
  /** Its name without octave ("F#") when note names are switched on. */
  readonly name: string | undefined
}

/**
 * Reads the session and settings once per render and returns a function that
 * describes any MIDI note. Also says how the scale is shown, which each view
 * turns into its own drawing.
 */
export function useNoteLooks() {
  const labels = useStore(settings, (state) => state.labels)
  const showDegrees = useStore(settings, (state) => state.degrees)
  const scaleDisplay = useStore(settings, (state) => state.scaleDisplay)
  const held = useStore(session, (state) => state.held)
  const scale = useStore(session, (state) => state.scale)
  const chord = useStore(session, (state) => state.chord)
  const selecting = useStore(session, (state) => state.selecting)
  const selection = useStore(session, (state) => state.selection)

  // While notes are being picked, the scale's marking is suspended: the user
  // is working out the scale, and an old one would only mislead. The scale
  // display setting can also switch it off. Names still follow `scale`.
  const shownScale = selecting || scaleDisplay === 'off' ? undefined : scale

  const scaleMask = useMemo(() => (shownScale ? maskOf(scaleNotes(shownScale)) : undefined), [shownScale])
  const chordMask = useMemo(() => (chord ? maskOf(chordNotes(chord)) : 0), [chord])
  const pressed = useMemo(() => new Set(held), [held])
  // Picked notes only show while a tool is collecting them.
  const selectedMask = useMemo(() => (selecting ? chromaMask(selection) : 0), [selecting, selection])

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

  const tonic = shownScale && toChroma(shownScale.tonic)
  const root = chord && toChroma(chord.root)

  const look = (midi: number): NoteLook => {
    const chroma = midi % OCTAVE
    const note = spellInScale(midi, scale)
    const inScale = scaleMask === undefined ? undefined : inMask(scaleMask, midi)
    return {
      note,
      pressed: pressed.has(midi),
      selected: inMask(selectedMask, midi),
      inScale,
      tonic: chroma === tonic,
      chordTone: inMask(chordMask, midi),
      chordRoot: chroma === root,
      degree: inScale ? degrees.get(chroma) : undefined,
      name: labels ? formatNote(pitchClass(note)) : undefined,
    }
  }

  return {
    look,
    /** The scale display mode in effect: `fill` colours the scale, `dim` greys out the rest. */
    fillScale: scaleDisplay === 'fill',
    /** Whether degrees are being shown, in which case the tonic reads "1" rather than wearing a marker. */
    showingDegrees: degrees.size > 0,
  }
}

/** The note under a point on screen: the nearest element inside `svg` that carries `data-midi`. */
function noteAt(svg: SVGSVGElement, x: number, y: number): number | undefined {
  const element = document.elementFromPoint(x, y)?.closest('[data-midi]')
  if (!(element instanceof SVGElement) || !svg.contains(element)) return undefined
  return Number(element.dataset.midi)
}

/**
 * Pointer handlers that play the notes under the pointer, to spread on an
 * SVG whose playable shapes carry `data-midi`. Works for several fingers at
 * once, and a pointer dragged across the drawing plays each note it crosses
 * (a glissando). Only the left mouse button plays.
 */
export function usePointerNotes() {
  /**
   * The note each active pointer is on. A pointer that has slid off the notes
   * stays in the map with `undefined` so it can slide back on.
   */
  const pointers = useRef(new Map<number, number | undefined>())

  /** Moves a pointer to a new note (or to none), releasing the old note and pressing the new. */
  const movePointer = (pointerId: number, midi: number | undefined) => {
    const source = `pointer:${pointerId}`
    const previous = pointers.current.get(pointerId)
    if (previous === midi) return
    if (previous !== undefined) noteOff(previous, source)
    if (midi !== undefined) noteOn(midi, source)
    pointers.current.set(pointerId, midi)
  }

  const end = (event: PointerEvent<SVGSVGElement>) => {
    movePointer(event.pointerId, undefined)
    pointers.current.delete(event.pointerId)
  }

  return {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      // Capturing keeps move and up events coming even if the pointer leaves the drawing.
      event.currentTarget.setPointerCapture(event.pointerId)
      movePointer(event.pointerId, noteAt(event.currentTarget, event.clientX, event.clientY))
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (!pointers.current.has(event.pointerId)) return // hovering, not pressing
      movePointer(event.pointerId, noteAt(event.currentTarget, event.clientX, event.clientY))
    },
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
    // A long press on a touch screen would otherwise open the context menu.
    onContextMenu: (event: MouseEvent<SVGSVGElement>) => event.preventDefault(),
  }
}
