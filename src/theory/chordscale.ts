/**
 * Chord-scale theory: which scales fit over a chord, and how bright or dark
 * the modes of a scale are.
 *
 * A scale fits a chord when it starts on the chord's root and contains every
 * chord tone. Its other notes are the colours it adds: tensions, which sit
 * well against the chord, or avoid notes, a half step above a chord tone,
 * which clash when held (F over C major, for example). Scales are ranked so
 * the ones with no avoid notes and the most familiar shapes come first.
 */

import type { Chord } from './chord.ts'
import { formatDegree } from './interval.ts'
import type { Interval } from './interval.ts'
import { OCTAVE, chromaMask, maskContains } from './note.ts'
import { SCALE_TYPES, scaleModes } from './scale.ts'
import type { Scale, ScaleType } from './scale.ts'
import { mod } from './util.ts'

/* ---------------------------------------------------------------------------
 * Scales over a chord
 * ------------------------------------------------------------------------ */

export interface ChordScale {
  readonly scale: Scale
  /** Intervals of the scale that are not chord tones and sit well against the chord. */
  readonly tensions: readonly Interval[]
  /** Intervals a half step above a chord tone, which clash when held. */
  readonly avoid: readonly Interval[]
}

/** Semitones of a chord's tones above its root. */
function chordSemitones(chord: Chord): number[] {
  return chord.type.intervals.map((interval) => mod(interval.semitones, OCTAVE))
}

/** Whether a chord type has a major third and a minor seventh, the sound of a dominant. */
function isDominantType(semitones: readonly number[]): boolean {
  return semitones.includes(4) && semitones.includes(10)
}

/**
 * Every scale (of the given types) on the chord's root that holds all its
 * tones, best first: fewest avoid notes, then seven-note scales before
 * others, then table order (diatonic modes before the rarer families).
 *
 * A perfect fifth in the chord is not required of the scale, since it
 * defines nothing (the altered scale fits G7#9 with its fifth altered). On a
 * dominant chord a b9 counts as a tension, as jazz players treat it.
 */
export function chordScales(chord: Chord, types: readonly ScaleType[] = SCALE_TYPES): ChordScale[] {
  const tones = chordSemitones(chord)
  const requiredMask = chromaMask(tones.filter((tone) => tone !== 7))
  const dominant = isDominantType(tones)
  const results = types.flatMap((type, order) => {
    const scaleSemitones = type.intervals.map((interval) => interval.semitones)
    if (!maskContains(chromaMask(scaleSemitones), requiredMask)) return []
    // Clashes count only against chord tones the scale actually has (not a fifth it alters).
    const sounding = tones.filter((tone) => scaleSemitones.includes(tone))
    const isAvoid = (interval: Interval) => {
      const semitones = mod(interval.semitones, OCTAVE)
      if (dominant && semitones === 1) return false
      return sounding.some((tone) => mod(semitones - tone, OCTAVE) === 1)
    }
    const colours = type.intervals.filter((interval) => !tones.includes(mod(interval.semitones, OCTAVE)))
    return [
      {
        result: {
          scale: { tonic: chord.root, type },
          tensions: colours.filter((interval) => !isAvoid(interval)),
          avoid: colours.filter(isAvoid),
        },
        order,
      },
    ]
  })
  return results
    .sort(
      (a, b) =>
        a.result.avoid.length - b.result.avoid.length ||
        Number(b.result.scale.type.intervals.length === 7) - Number(a.result.scale.type.intervals.length === 7) ||
        a.order - b.order,
    )
    .map(({ result }) => result)
}

/**
 * Writes colour notes as tensions above the chord's root: "9 #11 13".
 * Seconds, fourths and sixths are named as ninths, elevenths and thirteenths;
 * a minor third over a major-third chord is a #9, and a diminished fifth over
 * a chord with a perfect fifth is a #11, as players name them.
 */
export function formatTensions(intervals: readonly Interval[], chord?: Chord): string {
  const tones = chord ? chordSemitones(chord) : []
  return intervals
    .map((interval) => {
      if (interval.steps === 2 && interval.semitones === 3 && tones.includes(4)) return '#9'
      if (interval.steps === 4 && interval.semitones === 6 && tones.includes(7)) return '#11'
      const extended = [1, 3, 5].includes(interval.steps)
        ? { steps: interval.steps + 7, semitones: interval.semitones + OCTAVE }
        : interval
      return formatDegree(extended)
    })
    .join(' ')
}

/* ---------------------------------------------------------------------------
 * Mode brightness
 *
 * A mode is brighter the higher its degrees sit above the tonic: Lydian (with
 * its raised fourth) is the brightest diatonic mode, Locrian the darkest.
 * Adding up the semitones of every degree gives a number that orders them,
 * and neighbours in that order differ by a single altered degree.
 * ------------------------------------------------------------------------ */

/** Sum of the semitones of every degree: higher is brighter. */
export function brightness(type: ScaleType): number {
  return type.intervals.reduce((sum, interval) => sum + interval.semitones, 0)
}

/** The modes of a scale (those with names), brightest first, each on its own tonic. */
export function modesByBrightness(scale: Scale): Scale[] {
  return [...scaleModes(scale)].sort((a, b) => brightness(b.type) - brightness(a.type))
}

/** The same modes moved to one tonic, so they can be compared by ear: C lydian, C ionian, C mixolydian... */
export function parallelModes(scale: Scale): Scale[] {
  return modesByBrightness(scale).map((mode) => ({ tonic: scale.tonic, type: mode.type }))
}

export interface DegreeChange {
  /** Degree number, from 1. */
  readonly degree: number
  readonly from: Interval
  readonly to: Interval
}

/** The degrees whose interval differs between two scale types of the same size. */
export function degreeChanges(from: ScaleType, to: ScaleType): DegreeChange[] {
  if (from.intervals.length !== to.intervals.length) return []
  return from.intervals.flatMap((interval, index) => {
    const other = to.intervals[index]
    return interval.semitones === other.semitones ? [] : [{ degree: index + 1, from: interval, to: other }]
  })
}

/** Changes as text: "4 → #4", "b7 → 7, 3 → b3". */
export function formatDegreeChanges(changes: readonly DegreeChange[]): string {
  return changes.map((change) => `${formatDegree(change.from)} → ${formatDegree(change.to)}`).join(', ')
}
