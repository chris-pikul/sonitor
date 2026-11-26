/**
 * Chord progressions: a catalog of common ones, and parsing for typed input
 * in either roman numerals (`ii V I`) or chord symbols (`Dm G C`).
 */

import { parseChord } from './chord.ts'
import type { Chord } from './chord.ts'
import type { Note } from './note.ts'
import { parseRoman, romanToChord } from './roman.ts'
import type { RomanChord } from './roman.ts'

export interface Progression {
  readonly name: string
  /** The chords as roman numerals separated by spaces (see roman.ts for the convention). */
  readonly numerals: string
}

/**
 * Well known progressions. Numerals are relative to the major scale, so the
 * minor key entries spell out their flats (`bVI`, `bVII`).
 */
export const PROGRESSIONS: readonly Progression[] = [
  // Major key
  { name: 'Three chord', numerals: 'I IV V' },
  { name: 'Axis', numerals: 'I V vi IV' },
  { name: 'Axis (minor start)', numerals: 'vi IV I V' },
  { name: 'Doo-wop', numerals: 'I vi IV V' },
  { name: 'Turnaround', numerals: 'I vi ii V' },
  { name: 'Circle', numerals: 'vi ii V I' },
  { name: 'Jazz ii-V-I', numerals: 'ii7 V7 Imaj7' },
  { name: 'Royal road', numerals: 'IVmaj7 V7 iii7 vi7' },
  { name: 'Canon', numerals: 'I V vi iii IV I IV V' },
  { name: 'Twelve bar blues', numerals: 'I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7' },
  { name: 'Mixolydian vamp', numerals: 'I bVII IV' },
  { name: 'Lydian vamp', numerals: 'I II' },
  // Minor key
  { name: 'Minor ii-V-i', numerals: 'iiø7 V7 i7' },
  { name: 'Andalusian cadence', numerals: 'i bVII bVI V' },
  { name: 'Aeolian vamp', numerals: 'i bVI bVII' },
  { name: 'Dorian vamp', numerals: 'i IV' },
  { name: 'Phrygian vamp', numerals: 'i bII' },
]

/*
 * Separators between chords. Hyphens and dashes only separate roman numerals
 * ("ii-V-I"); in chord symbols a hyphen means minor ("C-7"), so it has to
 * stay inside the token there.
 */
const ROMAN_SEPARATORS = /[\s,|–—-]+/
const CHORD_SEPARATORS = /[\s,|–—]+/

/** Splits text into non-empty tokens and parses each one. */
function parseEach<T>(text: string, separators: RegExp, parse: (token: string) => T | undefined) {
  return text.split(separators).filter(Boolean).map(parse)
}

/**
 * Reads a progression written in roman numerals, such as `"ii7 - V7 - Imaj7"`.
 * Tokens that are not numerals come back as `undefined` in their position, so
 * the caller can point at exactly which chord was mistyped.
 */
export function parseProgression(text: string): (RomanChord | undefined)[] {
  return parseEach(text, ROMAN_SEPARATORS, parseRoman)
}

/**
 * Reads a progression written as chord symbols, such as `"Dm7 G7 Cmaj7"`.
 * Unrecognised tokens come back as `undefined`, as in `parseProgression`.
 * Pair with `chordToRoman` to analyse the chords in a key.
 */
export function parseChords(text: string): (Chord | undefined)[] {
  return parseEach(text, CHORD_SEPARATORS, parseChord)
}

/** The chords of a roman numeral progression in the key of `tonic`. */
export function resolveProgression(text: string, tonic: Note): (Chord | undefined)[] {
  return parseProgression(text).map((roman) => roman && romanToChord(roman, tonic))
}
