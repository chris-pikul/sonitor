/**
 * Intervals: the distance between two notes.
 *
 * Like notes, intervals keep their spelling. An interval is two numbers:
 * how many letter names it spans (`steps`) and how many semitones (`semitones`).
 * An augmented fourth and a diminished fifth are both 6 semitones, but one
 * spans 3 letters and the other 4, so C up an A4 is F# and C up a d5 is Gb.
 *
 * Scales and chords are defined as lists of intervals, and every spelled note
 * in the library is produced by `transpose`.
 */

import { LETTERS, OCTAVE, STEPS, formatAccidental, naturalSemitones, toPosition } from './note.ts'
import type { AccidentalStyle, Note } from './note.ts'
import { mod, strict } from './util.ts'

export interface Interval {
  /** Letter names spanned, zero based: a unison is 0, a third is 2, a ninth is 8. */
  readonly steps: number
  /** Size in semitones. Negative, along with `steps`, for a descending interval. */
  readonly semitones: number
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

/*
 * Interval names are a quality plus a number: P5, m3, A4, d7, M9.
 *
 * Unisons, fourths, and fifths (and their octaves) are the "perfect" family:
 *   ... dd  d  P  A  AA ...
 * Every other number is the "major/minor" family:
 *   ... dd  d  m  M  A  AA ...
 *
 * The reference size (P or M) of any number is simply its distance in the
 * major scale, which is `naturalSemitones`. A quality is then an offset in
 * semitones from that reference.
 */

/** Simple step counts (unison, fourth, fifth) that belong to the perfect family. */
const PERFECT_STEPS = [0, 3, 4]

/** Optional `-` for descending, a quality, then the interval number. */
const INTERVAL_PATTERN = /^(-)?(P|M|m|A+|d+)(\d+)$/

function isPerfect(steps: number): boolean {
  return PERFECT_STEPS.includes(steps % STEPS)
}

/** Semitone offset of a quality from the P/M reference, or `undefined` if the family is wrong. */
function qualityOffset(quality: string, perfect: boolean): number | undefined {
  switch (quality[0]) {
    case 'P':
      return perfect ? 0 : undefined // there is no "perfect third"
    case 'M':
      return perfect ? undefined : 0 // there is no "major fifth"
    case 'm':
      return perfect ? undefined : -1
    case 'A':
      return quality.length // A is +1, AA is +2
    default:
      // Diminished: one below perfect, but one below *minor* (so two below
      // the major reference) in the major/minor family.
      return -quality.length - (perfect ? 0 : 1)
  }
}

/** Reads an interval name such as `"P5"`, `"m3"`, `"A11"`, or `"-M2"`. */
export function parseInterval(text: string): Interval | undefined {
  const match = INTERVAL_PATTERN.exec(text.trim())
  if (!match) return undefined
  const [, descending, quality, number] = match

  const steps = Number(number) - 1 // interval numbers count from 1
  if (steps < 0) return undefined
  const offset = qualityOffset(quality, isPerfect(steps))
  if (offset === undefined) return undefined

  const semitones = naturalSemitones(steps) + offset
  return descending ? { steps: -steps, semitones: -semitones } : { steps, semitones }
}

/** Strict `parseInterval`: throws instead of returning `undefined`. */
export const toInterval = strict(parseInterval, 'interval')

/** Reads a space separated list of interval names. Used to define scales and chords. */
export function toIntervals(text: string): Interval[] {
  return text.split(' ').map(toInterval)
}

/** Writes an interval name. The inverse of `parseInterval`. */
export function formatInterval(interval: Interval): string {
  // Name the ascending form, then put the sign back.
  const sign = interval.steps < 0 ? -1 : 1
  const steps = sign * interval.steps
  const offset = sign * interval.semitones - naturalSemitones(steps)
  const perfect = isPerfect(steps)

  let quality: string
  if (offset > 0) quality = 'A'.repeat(offset)
  else if (offset === 0) quality = perfect ? 'P' : 'M'
  else if (offset === -1 && !perfect) quality = 'm'
  else quality = 'd'.repeat(-offset - (perfect ? 0 : 1))

  return `${sign < 0 ? '-' : ''}${quality}${steps + 1}`
}

/**
 * Writes an interval as a scale degree: the number, with an accidental showing
 * how it differs from the major scale. A m3 is `b3`, an A4 is `#4`, a P5 is
 * `5`. This is how the notes of a scale or chord are usually labelled ("1 b3
 * 5"), as opposed to the interval's formal name.
 */
export function formatDegree(interval: Interval, style: AccidentalStyle = 'ascii'): string {
  const offset = interval.semitones - naturalSemitones(interval.steps)
  return `${formatAccidental(offset, style)}${interval.steps + 1}`
}

// ---------------------------------------------------------------------------
// Notes and intervals
// ---------------------------------------------------------------------------

/**
 * Moves a note by an interval and spells the result correctly.
 *
 * The letter comes from counting steps; the accidental is then whatever makes
 * the semitone distance come out right. An octave is tracked only if the
 * starting note has one.
 */
export function transpose(note: Note, interval: Interval): Note {
  const from = toPosition(note)
  const to = from + interval.steps
  // Distance between the two *natural* letters; the rest must be accidental.
  const naturalDistance = naturalSemitones(to) - naturalSemitones(from)
  return {
    letter: LETTERS[mod(to, STEPS)],
    alter: note.alter + interval.semitones - naturalDistance,
    octave: note.octave === undefined ? undefined : Math.floor(to / STEPS),
  }
}

/**
 * The interval from one note to another.
 *
 * When both notes have octaves the result is exact and may be descending or
 * wider than an octave. Otherwise there is no register to compare, so the
 * result is the ascending interval within one octave (C to A is a M6, never
 * a descending m3).
 */
export function intervalBetween(from: Note, to: Note): Interval {
  const start = toPosition(from)
  const steps =
    from.octave === undefined || to.octave === undefined
      ? mod(toPosition(to) - start, STEPS)
      : toPosition(to) - start
  const naturalDistance = naturalSemitones(start + steps) - naturalSemitones(start)
  return { steps, semitones: naturalDistance + to.alter - from.alter }
}

/** Stacks two intervals: M3 + m3 is P5. */
export function addIntervals(a: Interval, b: Interval): Interval {
  return { steps: a.steps + b.steps, semitones: a.semitones + b.semitones }
}

/** The interval left after removing `b` from `a`: P5 - M3 is m3. */
export function subtractIntervals(a: Interval, b: Interval): Interval {
  return { steps: a.steps - b.steps, semitones: a.semitones - b.semitones }
}

/** Folds an interval into one ascending octave: M9 becomes M2, a descending m3 becomes M6. */
export function simplifyInterval(interval: Interval): Interval {
  const octaves = Math.floor(interval.steps / STEPS)
  return { steps: interval.steps - STEPS * octaves, semitones: interval.semitones - OCTAVE * octaves }
}
