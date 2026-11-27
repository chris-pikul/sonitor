/**
 * Voice leading: choosing which octave each chord tone goes in so that, from
 * one chord to the next, every voice moves as little as possible. This is
 * what makes a progression sound connected rather than like a series of
 * jumps, and it is how a keyboard player would naturally play it.
 *
 * Works on MIDI numbers and pitch classes (0 to 11): by the time a chord is
 * voiced its spelling no longer matters, only where its notes sound.
 */

import { OCTAVE } from './note.ts'

/** Range the upper voices are kept in: E3 to G5. */
const UPPER_LOW = 52
const UPPER_HIGH = 79

/** Where a first chord, with nothing to lead from, is placed: its lowest note from G3 up. */
const FIRST_LOW = 55

/** Range of the bass note: C2 to B2, under the upper voices. */
const BASS_LOW = 36

/** The lowest MIDI number at or above `from` with this pitch class. */
function atOrAbove(chroma: number, from: number): number {
  return from + ((((chroma - from) % OCTAVE) + OCTAVE) % OCTAVE)
}

/** A close voicing of pitch classes in the given order, its first note at or above `from`. */
function stack(chromas: readonly number[], from: number): number[] {
  const notes: number[] = []
  for (const chroma of chromas) notes.push(atOrAbove(chroma, notes.length === 0 ? from : notes[notes.length - 1] + 1))
  return notes
}

/**
 * How far the voices move from `previous` to `next`: the total distance in
 * semitones, pairing voices in order when both chords have the same number,
 * otherwise taking each new note's distance to the nearest previous one.
 */
function movement(previous: readonly number[], next: readonly number[]): number {
  if (previous.length === next.length)
    return next.reduce((sum, midi, index) => sum + Math.abs(midi - previous[index]), 0)
  return next.reduce((sum, midi) => sum + Math.min(...previous.map((other) => Math.abs(midi - other))), 0)
}

/**
 * Voices the upper part of a chord (its pitch classes, root first) close to
 * `previous`. Every inversion is tried in every octave that fits the range,
 * and the one that moves least wins. With nothing to lead from, the chord is
 * placed in root position from G3 up.
 */
export function voiceLead(chromas: readonly number[], previous?: readonly number[]): number[] {
  if (chromas.length === 0) return []
  if (!previous || previous.length === 0) return stack(chromas, FIRST_LOW)

  let best: number[] = []
  let bestCost = Infinity
  for (let inversion = 0; inversion < chromas.length; inversion++) {
    const order = [...chromas.slice(inversion), ...chromas.slice(0, inversion)]
    for (let from = UPPER_LOW; from < UPPER_LOW + OCTAVE; from++) {
      const candidate = stack(order, from)
      if (candidate[0] !== from || candidate[candidate.length - 1] > UPPER_HIGH) continue
      const cost = movement(previous, candidate)
      if (cost < bestCost) {
        best = candidate
        bestCost = cost
      }
    }
  }
  return best.length > 0 ? best : stack(chromas, FIRST_LOW)
}

/** The bass note for a pitch class, in the octave from C2. */
export function bassNote(chroma: number): number {
  return atOrAbove(chroma, BASS_LOW)
}
