/**
 * Keys: key signatures, the circle of fifths, and the chords inside a scale.
 *
 * There is no separate "key" type. A key is just a `Scale` (usually major or
 * minor), so everything here also works for modes.
 */

import { chordTypeOf } from './chord.ts'
import type { Chord } from './chord.ts'
import { intervalBetween } from './interval.ts'
import { OCTAVE, STEPS } from './note.ts'
import type { Letter, Note } from './note.ts'
import { MAJOR, MINOR, scaleNotes } from './scale.ts'
import type { Scale } from './scale.ts'
import { mod } from './util.ts'

// ---------------------------------------------------------------------------
// The line of fifths
// ---------------------------------------------------------------------------

/*
 * Stack perfect fifths and the note names come out in a fixed order:
 *
 *   ... Fb Cb Gb Db Ab Eb Bb  F  C  G  D  A  E  B  F# C# G# ...
 *   ...                   -2 -1  0  1  2  3  4  5  6  7  8  ...
 *
 * A note's position on this line, counted from C, is also the key signature
 * of the major key on that note: G is 1 (one sharp), Eb is -3 (three flats).
 * The circle of fifths is this line bent round so that enharmonic notes meet.
 */

/** Letters in fifths order. One pass through them covers seven fifths. */
const FIFTHS_LETTERS: readonly Letter[] = ['F', 'C', 'G', 'D', 'A', 'E', 'B']

/** Index of C in `FIFTHS_LETTERS`, the zero point of the line. */
const C_INDEX = 1

/** Position of a note on the line of fifths (C is 0, G is 1, F is -1). */
export function toFifths(note: Note): number {
  // Each accidental moves a whole pass (seven fifths) along the line.
  return FIFTHS_LETTERS.indexOf(note.letter) - C_INDEX + STEPS * note.alter
}

/** The note at a position on the line of fifths. The inverse of `toFifths`. */
export function fifthsToNote(fifths: number): Note {
  const index = fifths + C_INDEX
  return { letter: FIFTHS_LETTERS[mod(index, STEPS)], alter: Math.floor(index / STEPS) }
}

// ---------------------------------------------------------------------------
// Key signatures and the circle
// ---------------------------------------------------------------------------

/**
 * Key signature of a scale: the number of sharps (positive) or flats
 * (negative). It is simply the accidentals of the scale's notes added up,
 * which is right for every mode of the major scale: D dorian is 0, like the
 * C major it shares its notes with.
 *
 * For scales that are not diatonic the number is still the net accidental
 * count, but it no longer corresponds to a standard key signature.
 */
export function keySignature(scale: Scale): number {
  return scaleNotes(scale).reduce((sum, note) => sum + note.alter, 0)
}

/** One spelling of a position on the circle of fifths. */
export interface CircleKey {
  /** Sharps (positive) or flats (negative) in the key signature. */
  readonly signature: number
  readonly major: Scale
  /** The relative minor, which shares the signature. */
  readonly minor: Scale
}

/** Key signatures with more accidentals than this are not used in practice. */
const MAX_SIGNATURE = 7

/** Fifths from a major tonic up to its relative minor (C to A). */
const RELATIVE_MINOR_FIFTHS = 3

/**
 * The circle of fifths: twelve positions clockwise from C, each holding the
 * key or keys written there. Most positions have one spelling; the three at
 * the bottom have two enharmonic ones (B/Cb, F#/Gb, C#/Db), sharp side first.
 */
export function circleOfFifths(): CircleKey[][] {
  return Array.from({ length: OCTAVE }, (_, position) =>
    // Going clockwise by `position` fifths lands on the same pitch as going
    // anticlockwise by `12 - position`. Keep whichever spellings are usable.
    [position, position - OCTAVE]
      .filter((signature) => Math.abs(signature) <= MAX_SIGNATURE)
      .map((signature) => ({
        signature,
        major: { tonic: fifthsToNote(signature), type: MAJOR },
        minor: { tonic: fifthsToNote(signature + RELATIVE_MINOR_FIFTHS), type: MINOR },
      })),
  )
}

// ---------------------------------------------------------------------------
// Chords in a key
// ---------------------------------------------------------------------------

/**
 * The chord built on each degree of a scale by stacking thirds, which means
 * taking every other scale note. `size` is the number of notes: 3 for triads,
 * 4 for sevenths, 5 for ninths.
 *
 * The result lines up with `scaleNotes`: entry 0 is the chord on the tonic.
 * A degree is `undefined` when its notes form no chord in the dictionary,
 * which happens in the more unusual scales. "Every other note" is only a
 * stack of thirds in seven note scales, so use this with those.
 */
export function diatonicChords(scale: Scale, size = 3): (Chord | undefined)[] {
  const notes = scaleNotes(scale)
  return notes.map((root, degree) => {
    const tones = Array.from({ length: size }, (_, index) => notes[(degree + 2 * index) % notes.length])
    const type = chordTypeOf(tones.map((tone) => intervalBetween(root, tone)))
    return type && { root, type }
  })
}

/** Writes a key signature for people: "no sharps or flats", "1 sharp", "3 flats". */
export function formatKeySignature(signature: number): string {
  if (signature === 0) return 'no sharps or flats'
  const count = Math.abs(signature)
  const kind = signature > 0 ? 'sharp' : 'flat'
  return `${count} ${kind}${count === 1 ? '' : 's'}`
}

/** Line-of-fifths positions of the first sharp (F#) and the first flat (Bb). */
const FIRST_SHARP = 6
const FIRST_FLAT = -2

/**
 * The accidentals of a key signature, in the order they are written: sharps
 * F# C# G# D# A# E# B#, flats Bb Eb Ab Db Gb Cb Fb. Both orders are simply
 * walks along the line of fifths, outward from C.
 */
export function keySignatureNotes(signature: number): Note[] {
  const count = Math.min(Math.abs(signature), STEPS)
  const start = signature > 0 ? FIRST_SHARP : FIRST_FLAT
  const direction = signature > 0 ? 1 : -1
  return Array.from({ length: count }, (_, index) => fifthsToNote(start + direction * index))
}

