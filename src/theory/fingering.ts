/**
 * Guitar chord shapes: playable fingerings of a chord in any string tuning.
 *
 * The search slides a window of a few frets (a hand span) up the neck. In
 * each position every string is muted, open, or fretted inside the window on
 * a chord tone, and a shape is kept when it is playable and complete:
 * - the lowest sounding note is the root (or the bass of a slash chord);
 * - every chord tone is there except the ones guitarists leave out (the
 *   fifth, and the ninth of a six-note chord);
 * - muted strings are only at the edges, never between sounding strings;
 * - at most four fingers, counting a barre (one finger across several
 *   strings at the lowest fret) as one.
 *
 * Shapes are ranked by how easy they are: low on the neck, few fingers, few
 * muted strings, open strings welcome.
 */

import type { Chord } from './chord.ts'
import { OCTAVE, toChroma, toMidi } from './note.ts'
import type { GuitarTuning } from './guitar.ts'
import { mod } from './util.ts'

export interface ChordShape {
  /** Fret per string, lowest string first; 0 is open, `null` muted. */
  readonly frets: readonly (number | null)[]
  /** Sounding MIDI notes, lowest string first. */
  readonly midis: readonly number[]
  /** The fret the diagram should start from (1 unless the shape sits higher). */
  readonly baseFret: number
  /** A finger laid across strings `from` to `to` (indexes, inclusive) at `fret`. */
  readonly barre?: { readonly fret: number; readonly from: number; readonly to: number }
}

export interface ShapeOptions {
  /** Frets a hand covers without moving. */
  readonly span?: number
  /** Highest fret the window may start at. */
  readonly maxFret?: number
  /** How many shapes to return. */
  readonly limit?: number
}

const MAX_FINGERS = 4

/** Fingers needed, and the barre that makes it possible, if any. */
function fingering(frets: readonly (number | null)[]) {
  const fretted = frets.flatMap((fret, string) => (fret ? [{ fret, string }] : []))
  if (fretted.length === 0) return { fingers: 0, barre: undefined }
  const lowest = Math.min(...fretted.map((entry) => entry.fret))
  const atLowest = fretted.filter((entry) => entry.fret === lowest)
  if (atLowest.length >= 2) {
    const from = atLowest[0].string
    const to = atLowest[atLowest.length - 1].string
    // A barre presses every string it crosses, so none of them may be open or muted.
    const coverable = frets.slice(from, to + 1).every((fret) => fret !== null && fret >= lowest)
    if (coverable) {
      return { fingers: 1 + fretted.filter((entry) => entry.fret > lowest).length, barre: { fret: lowest, from, to } }
    }
  }
  return { fingers: fretted.length, barre: undefined }
}

/** Playable shapes for a chord in a tuning, easiest first. */
export function chordShapes(chord: Chord, tuning: GuitarTuning, options: ShapeOptions = {}): ChordShape[] {
  const { span = 4, maxFret = 12, limit = 12 } = options
  const strings = tuning.map(toMidi)
  const tones = chord.type.intervals.map((interval) => mod(toChroma(chord.root) + interval.semitones, OCTAVE))
  const optional = new Set(
    chord.type.intervals
      .filter(
        (interval) =>
          (interval.steps === 4 && interval.semitones === 7) ||
          (chord.type.intervals.length >= 6 && interval.steps === 8 && interval.semitones === 14),
      )
      .map((interval) => mod(toChroma(chord.root) + interval.semitones, OCTAVE)),
  )
  const required = tones.filter((tone) => !optional.has(tone))
  const bass = toChroma(chord.bass ?? chord.root)
  const allowed = new Set([...tones, bass])
  const minSounding = Math.max(3, strings.length - 2)

  const found = new Map<string, { shape: ChordShape; score: number }>()

  for (let start = 1; start <= maxFret; start++) {
    // Each string's choices in this position: muted, open, or a chord tone inside the window.
    const choices = strings.map((open) => {
      const frets: (number | null)[] = [null]
      for (const fret of [0, ...Array.from({ length: span }, (_, index) => start + index)]) {
        if (allowed.has(mod(open + fret, OCTAVE))) frets.push(fret)
      }
      return frets
    })

    const current: (number | null)[] = []
    const visit = (string: number) => {
      if (string < strings.length) {
        for (const fret of choices[string]) {
          current[string] = fret
          visit(string + 1)
        }
        return
      }
      const sounding = current.flatMap((fret, index) => (fret === null ? [] : [index]))
      if (sounding.length < minSounding) return
      // Mutes only at the edges: the sounding strings must be one unbroken run.
      if (sounding[sounding.length - 1] - sounding[0] + 1 !== sounding.length) return
      const midis = sounding.map((index) => strings[index] + current[index]!)
      if (mod(Math.min(...midis), OCTAVE) !== bass) return
      const present = new Set(midis.map((midi) => mod(midi, OCTAVE)))
      if (!required.every((tone) => present.has(tone))) return

      const { fingers, barre } = fingering(current)
      if (fingers > MAX_FINGERS) return
      const fretted = current.filter((fret): fret is number => fret !== null && fret > 0)
      const low = fretted.length > 0 ? Math.min(...fretted) : 0
      const high = fretted.length > 0 ? Math.max(...fretted) : 0
      if (high - low >= span) return

      const opens = current.filter((fret) => fret === 0).length
      const mutes = strings.length - sounding.length
      const missing = optional.size - [...optional].filter((tone) => present.has(tone)).length
      // Open strings help in first position; mixed with a shape high on the neck they are awkward.
      const openScore = high <= span ? -0.6 * opens : 0.4 * opens
      const score = low * 1.2 + fingers + mutes * 1.5 + openScore + (barre ? 0.5 : 0) + missing * 0.8 + (high - low) * 0.5

      const key = current.join(',')
      if (!found.has(key)) {
        found.set(key, {
          shape: { frets: [...current], midis, baseFret: high <= span ? 1 : low, barre },
          score,
        })
      }
    }
    visit(0)
  }

  return [...found.values()]
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((entry) => entry.shape)
}

/** A shape as tab-style text, lowest string first: "x32010". Frets above 9 are separated: "x-10-12-12-12-10". */
export function formatShape(shape: ChordShape): string {
  const marks = shape.frets.map((fret) => (fret === null ? 'x' : String(fret)))
  return marks.some((mark) => mark.length > 1) ? marks.join('-') : marks.join('')
}
