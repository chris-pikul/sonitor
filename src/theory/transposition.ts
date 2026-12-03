/**
 * Moving music to another key, and the guitarist's version of it: the capo.
 *
 * Transposing from one key to another moves every note by the interval
 * between the tonics, so spelling follows the new key (F major to G major
 * turns Bb into C, not B#). Moving by a bare number of semitones has no key
 * to follow, so it uses the usual interval for each size and respells any
 * awkward spelling that results (double sharps, B#, Fb).
 *
 * A capo raises every open string, so chord shapes from one key sound in
 * another: G shapes with a capo at fret 3 sound in Bb. The common open shapes
 * are listed so a key can be matched to the shapes that play it most easily.
 */

import type { Chord } from './chord.ts'
import { intervalBetween, toIntervals, transpose } from './interval.ts'
import type { Interval } from './interval.ts'
import { OCTAVE, chromaToNote, pitchClass, toChroma, toNote } from './note.ts'
import type { Note } from './note.ts'
import { MAJOR, MINOR, spellScale } from './scale.ts'
import { mod } from './util.ts'

/** The usual interval for each number of semitones from 0 to 11. */
const BY_SEMITONES = toIntervals('P1 m2 M2 m3 M3 P4 A4 P5 m6 M6 m7 M7')

/** The interval that moves a key with tonic `from` to tonic `to`, upward within an octave. */
export function keyInterval(from: Note, to: Note): Interval {
  return intervalBetween(pitchClass(from), pitchClass(to))
}

/** The usual interval for a number of semitones (folded into one octave, upward). */
export function semitoneInterval(semitones: number): Interval {
  return BY_SEMITONES[mod(semitones, OCTAVE)]
}

/**
 * A note in its everyday spelling: no double sharps or flats, and no E#, B#,
 * Cb or Fb (Fx becomes G, B# becomes C). Other single accidentals are kept.
 */
export function plainSpelling(note: Note): Note {
  const odd =
    Math.abs(note.alter) >= 2 ||
    (note.alter === 1 && (note.letter === 'E' || note.letter === 'B')) ||
    (note.alter === -1 && (note.letter === 'C' || note.letter === 'F'))
  if (!odd) return note
  const respelled = chromaToNote(toChroma(note), note.alter > 0 ? 'sharp' : 'flat')
  return note.octave === undefined ? respelled : { ...respelled, octave: note.octave }
}

/** A chord moved by an interval, root and bass alike. */
export function transposeChord(chord: Chord, interval: Interval, plain = false): Chord {
  const move = (note: Note) => (plain ? plainSpelling(transpose(note, interval)) : transpose(note, interval))
  return { root: move(chord.root), type: chord.type, bass: chord.bass && move(chord.bass) }
}

/* ---------------------------------------------------------------------------
 * Capo
 * ------------------------------------------------------------------------ */

/** Keys whose chords lie well on a guitar in open position. */
export const OPEN_SHAPE_KEYS: Record<'major' | 'minor', readonly Note[]> = {
  major: ['C', 'A', 'G', 'E', 'D'].map(toNote),
  minor: ['Am', 'Em', 'Dm'].map((name) => toNote(name.slice(0, -1))),
}

/** Highest capo position offered; past this the neck gets cramped. */
export const MAX_CAPO = 9

export interface CapoOption {
  /** The key of the shapes played. */
  readonly shapes: Note
  /** Fret the capo sits at; 0 means no capo. */
  readonly fret: number
}

/** The open shape keys that sound in `key` with a capo at fret 0 to `MAX_CAPO`, lowest capo first. */
export function capoOptions(key: Note, minor: boolean): CapoOption[] {
  return OPEN_SHAPE_KEYS[minor ? 'minor' : 'major']
    .map((shapes) => ({ shapes, fret: mod(toChroma(key) - toChroma(shapes), OCTAVE) }))
    .filter((option) => option.fret <= MAX_CAPO)
    .sort((a, b) => a.fret - b.fret)
}

/** The key that shapes from `shapes` sound in with a capo at `fret`, spelled the usual way for a key. */
export function soundingKey(shapes: Note, fret: number, minor: boolean): Note {
  return spellScale(mod(toChroma(shapes) + fret, OCTAVE), minor ? MINOR : MAJOR).tonic
}
