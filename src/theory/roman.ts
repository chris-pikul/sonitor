/**
 * Roman numerals: chords written relative to a key, such as `ii7` or `bVII`.
 *
 * A numeral is stored as an interval above the tonic plus a chord type, so it
 * turns into a real chord in any key with one `transpose`.
 *
 * Convention: numerals are always measured against the MAJOR scale, whatever
 * the key's mode. The chord on the third degree of C minor is written `bIII`
 * (E flat), not `III`. This is the usual pop and jazz convention and it means
 * a numeral names the same chord no matter which mode surrounds it.
 */

import { findChordType } from './chord.ts'
import type { Chord, ChordType } from './chord.ts'
import { intervalBetween, simplifyInterval, transpose } from './interval.ts'
import type { Interval } from './interval.ts'
import { formatAccidental, naturalSemitones, parseAccidentals } from './note.ts'
import type { AccidentalStyle, Note } from './note.ts'
import { strict } from './util.ts'

export interface RomanChord {
  /** Distance of the chord's root above the tonic. */
  readonly root: Interval
  readonly type: ChordType
  /**
   * For a secondary chord such as `V7/ii`: the numeral after the slash. The
   * chord is then read in the major key of that numeral's root instead of the
   * home key.
   */
  readonly of?: RomanChord
}

/** Numerals by scale degree, zero based. */
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

/**
 * Accidentals, a numeral in one case, then the chord symbol.
 * Longer numerals are tried first so `VII` is not read as `V` followed by `II`.
 */
const ROMAN_PATTERN = (() => {
  const upper = [...NUMERALS].sort((a, b) => b.length - a.length).join('|')
  return new RegExp(`^([b#♭♯]*)(${upper}|${upper.toLowerCase()})(.*)$`, 'u')
})()

/**
 * Symbols that roman numeral writing prefers over the chord dictionary's
 * first symbol, by chord type name.
 */
const ROMAN_SYMBOLS: Record<string, string> = {
  diminished: '°',
  'diminished seventh': '°7',
  'half-diminished seventh': 'ø7',
  augmented: '+',
}

/** True for chord types built on a minor third, which are written in lower case. */
function hasMinorThird(type: ChordType): boolean {
  return type.intervals.some((interval) => interval.steps === 2 && interval.semitones === 3)
}

/**
 * Reads a roman numeral chord: `"IV"`, `"ii7"`, `"bVII"`, `"vii°"`, `"V7/V"`.
 *
 * Case carries the third: a lower case numeral is minor, so `ii7` is a minor
 * seventh and `V7` a dominant seventh. Whatever follows the numeral is an
 * ordinary chord symbol.
 */
export function parseRoman(text: string): RomanChord | undefined {
  const match = ROMAN_PATTERN.exec(text.trim())
  if (!match) return undefined
  const [, accidentals, numeral, rest] = match

  // A trailing "/numeral" marks a secondary chord. Anything else after a
  // slash (as in "6/9") stays part of the chord symbol.
  const slash = rest.lastIndexOf('/')
  const of = slash < 0 ? undefined : parseRoman(rest.slice(slash + 1))
  const symbol = of ? rest.slice(0, slash) : rest

  // Lower case implies minor, so "ii7" is looked up as "m7". If that is not a
  // symbol ("vii°" would become "m°"), the symbol already says everything.
  const lowerCase = numeral !== numeral.toUpperCase()
  const type = (lowerCase ? findChordType(`m${symbol}`) : undefined) ?? findChordType(symbol)
  if (!type) return undefined

  const steps = NUMERALS.indexOf(numeral.toUpperCase())
  const semitones = naturalSemitones(steps) + parseAccidentals(accidentals)
  return { root: { steps, semitones }, type, of }
}

/** Strict `parseRoman`: throws instead of returning `undefined`. */
export const toRoman = strict(parseRoman, 'roman numeral')

/** Writes a roman numeral chord. The inverse of `parseRoman`. */
export function formatRoman(roman: RomanChord, style: AccidentalStyle = 'ascii'): string {
  const { steps, semitones } = roman.root
  // The accidental is how far the root sits from the major scale degree.
  const accidental = formatAccidental(semitones - naturalSemitones(steps), style)

  const minor = hasMinorThird(roman.type)
  const numeral = minor ? NUMERALS[steps].toLowerCase() : NUMERALS[steps]

  let symbol = ROMAN_SYMBOLS[roman.type.name] ?? roman.type.symbols[0]
  // Lower case already says "minor", so drop the leading "m" ("m7" to "7").
  // The check for "aj" protects any symbol that begins with "maj".
  if (minor && /^m(?!aj)/.test(symbol)) symbol = symbol.slice(1)

  const of = roman.of ? `/${formatRoman(roman.of, style)}` : ''
  return `${accidental}${numeral}${symbol}${of}`
}

/** The actual chord a numeral stands for in the key of `tonic`. */
export function romanToChord(roman: RomanChord, tonic: Note): Chord {
  // A secondary chord is measured from the root of the chord it points at.
  const center = roman.of ? romanToChord(roman.of, tonic).root : tonic
  return { root: transpose(center, roman.root), type: roman.type }
}

/**
 * The numeral for a chord in the key of `tonic`. Works for any chord, in or
 * out of the key: Bb major in C comes back as `bVII`. A slash chord's bass
 * note is not represented.
 */
export function chordToRoman(chord: Chord, tonic: Note): RomanChord {
  return { root: simplifyInterval(intervalBetween(tonic, chord.root)), type: chord.type }
}
