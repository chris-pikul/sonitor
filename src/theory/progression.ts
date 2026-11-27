/**
 * Chord progressions: a catalog of common ones, and parsing for typed input
 * in either roman numerals (`ii V I`) or chord symbols (`Dm G C`).
 */

import { parseChord } from './chord.ts'
import type { Chord } from './chord.ts'
import type { Note } from './note.ts'
import { chordToRoman, parseRoman, romanToChord } from './roman.ts'
import type { RomanChord } from './roman.ts'

export interface Progression {
  readonly name: string
  /** The chords as roman numerals separated by spaces (see roman.ts for the convention). */
  readonly numerals: string
  /** Whether it is heard as being in a major or a minor key. */
  readonly mode: 'major' | 'minor'
}

/**
 * Well known progressions. Numerals are relative to the major scale, so the
 * minor key entries spell out their flats (`bVI`, `bVII`).
 */
export const PROGRESSIONS: readonly Progression[] = [
  // Major key
  { name: 'Three chord', numerals: 'I IV V', mode: 'major' },
  { name: 'Axis', numerals: 'I V vi IV', mode: 'major' },
  { name: 'Axis (minor start)', numerals: 'vi IV I V', mode: 'major' },
  { name: 'Doo-wop', numerals: 'I vi IV V', mode: 'major' },
  { name: 'Turnaround', numerals: 'I vi ii V', mode: 'major' },
  { name: 'Circle', numerals: 'vi ii V I', mode: 'major' },
  { name: 'Jazz ii-V-I', numerals: 'ii7 V7 Imaj7', mode: 'major' },
  { name: 'Royal road', numerals: 'IVmaj7 V7 iii7 vi7', mode: 'major' },
  { name: 'Canon', numerals: 'I V vi iii IV I IV V', mode: 'major' },
  { name: 'Twelve bar blues', numerals: 'I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7', mode: 'major' },
  { name: 'Mixolydian vamp', numerals: 'I bVII IV', mode: 'major' },
  { name: 'Lydian vamp', numerals: 'I II', mode: 'major' },
  // Minor key
  { name: 'Minor ii-V-i', numerals: 'iiø7 V7 i7', mode: 'minor' },
  { name: 'Andalusian cadence', numerals: 'i bVII bVI V', mode: 'minor' },
  { name: 'Aeolian vamp', numerals: 'i bVI bVII', mode: 'minor' },
  { name: 'Dorian vamp', numerals: 'i IV', mode: 'minor' },
  { name: 'Phrygian vamp', numerals: 'i bII', mode: 'minor' },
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

// ---------------------------------------------------------------------------
// Mixed input
// ---------------------------------------------------------------------------

/** One chord of typed input: the text as typed, and the numeral it means, if it means one. */
export interface ProgressionToken {
  readonly text: string
  readonly roman: RomanChord | undefined
}

/** Separators between chords that cannot occur inside a numeral or a chord symbol. */
const MIXED_SEPARATORS = /[\s,|–—]+/

/**
 * Reads typed input that may mix roman numerals and chord symbols, such as
 * `"ii7 G7 Imaj7"` or `"Dm7-G7-Cmaj7"`. Chord symbols are turned into
 * numerals in the key of `tonic`, so the whole progression can be stored
 * key-free and moved to any key. A token that is neither keeps its text and
 * has no numeral, so the caller can point at it.
 *
 * Hyphens are tried both ways: "C-7" is a chord (C minor seventh), while in
 * "ii-V-I" they separate numerals.
 */
export function parseMixedProgression(text: string, tonic: Note): ProgressionToken[] {
  const read = (token: string): RomanChord | undefined => {
    const roman = parseRoman(token)
    if (roman) return roman
    const chord = parseChord(token)
    return chord && chordToRoman(chord, tonic)
  }
  return text
    .split(MIXED_SEPARATORS)
    .filter(Boolean)
    .flatMap((token) => {
      const roman = read(token)
      if (roman || !token.includes('-')) return [{ text: token, roman }]
      return token
        .split('-')
        .filter(Boolean)
        .map((part) => ({ text: part, roman: read(part) }))
    })
}

// ---------------------------------------------------------------------------
// Analysis
// ---------------------------------------------------------------------------

/**
 * The three harmonic functions. Tonic chords feel settled, predominant chords
 * move away and prepare the dominant, and dominant chords pull back home.
 */
export type HarmonicFunction = 'tonic' | 'predominant' | 'dominant'

/** Steps of the scale degrees, zero based, that belong to each function. */
const TONIC_DEGREES = [0, 2, 5] // I iii vi
const PREDOMINANT_DEGREES = [1, 3] // ii IV

/**
 * The function of a chord, by the scale degree of its root: I, iii, and vi
 * are tonic; ii and IV predominant; V and vii dominant. Altered roots keep
 * their degree's function (bVI is a tonic substitute, bVII leans dominant).
 * A secondary chord ("V7/ii") points at its target, so it counts as dominant.
 */
export function harmonicFunction(roman: RomanChord): HarmonicFunction {
  if (roman.of) return 'dominant'
  const degree = ((roman.root.steps % 7) + 7) % 7
  if (TONIC_DEGREES.includes(degree)) return 'tonic'
  if (PREDOMINANT_DEGREES.includes(degree)) return 'predominant'
  return 'dominant'
}

/** How a progression ends. */
export type Cadence = 'authentic' | 'plagal' | 'deceptive' | 'half'

/** Whether a numeral's root is this many letter steps and semitones above the tonic, and is not a secondary chord. */
function rootIs(roman: RomanChord | undefined, steps: number, semitones: number): boolean {
  return roman !== undefined && !roman.of && roman.root.steps === steps && roman.root.semitones === semitones
}

/**
 * The cadence at the end of a progression, if it ends on one:
 * - authentic: V (or vii) to I, the strongest close.
 * - plagal: IV to I, the "amen" close.
 * - deceptive: V to vi (or bVI), where the ear expects I.
 * - half: ending on V, a pause that asks to continue.
 */
export function cadenceOf(romans: readonly RomanChord[]): Cadence | undefined {
  const last = romans.at(-1)
  const before = romans.at(-2)
  if (rootIs(last, 4, 7)) return 'half'
  const fromDominant = rootIs(before, 4, 7) || rootIs(before, 6, 11)
  if (fromDominant && rootIs(last, 0, 0)) return 'authentic'
  if (fromDominant && (rootIs(last, 5, 9) || rootIs(last, 5, 8))) return 'deceptive'
  if (rootIs(before, 3, 5) && rootIs(last, 0, 0)) return 'plagal'
  return undefined
}
