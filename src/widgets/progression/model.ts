/**
 * The progression builder's model: what the numerals in the settings mean in
 * the current key, how they are voiced, and which chords are offered for
 * adding. Pure functions over the theory library.
 */

import {
  MAJOR,
  MINOR,
  bassNote,
  chordNotes,
  chordToRoman,
  diatonicChords,
  formatChord,
  formatRoman,
  parseRoman,
  romanToChord,
  toChroma,
  toNote,
  voiceLead,
} from '../../theory/index.ts'
import type { Chord, Note, RomanChord, Scale } from '../../theory/index.ts'

/** The key used when no scale is selected. */
const DEFAULT_TONIC = toNote('C')

/** Chords are built by stacking every other note, which needs a seven-note scale. */
const HEPTATONIC = 7

/**
 * The scale chords are taken from: the selected one if it has seven notes,
 * otherwise the major scale on its tonic (or on C with nothing selected).
 */
export function harmonyScale(scale: Scale | undefined): Scale {
  if (scale && scale.type.intervals.length === HEPTATONIC) return scale
  return { tonic: scale?.tonic ?? DEFAULT_TONIC, type: MAJOR }
}

/** The numerals stored in the settings, one string per chord. Unreadable entries are dropped. */
export function storedNumerals(text: string): string[] {
  return text.split(/\s+/).filter((token) => parseRoman(token) !== undefined)
}

/** One chord of the progression, as shown on its card. */
export interface ProgressionChord {
  readonly numeral: string
  readonly roman: RomanChord
  readonly chord: Chord
}

/** The progression's chords in the key of `tonic`. */
export function resolveChords(numerals: readonly string[], tonic: Note): ProgressionChord[] {
  return numerals.flatMap((numeral) => {
    const roman = parseRoman(numeral)
    return roman ? [{ numeral, roman, chord: romanToChord(roman, tonic) }] : []
  })
}

/**
 * MIDI notes to play for each chord: a bass note (the root, or the bass of a
 * slash chord) in the octave from C2, with the rest of the chord above. With
 * `smooth`, each chord's upper voices move as little as possible from the
 * chord before; otherwise every chord is in root position.
 */
export function voiceChords(chords: readonly Chord[], smooth: boolean): number[][] {
  let previous: number[] | undefined
  return chords.map((chord) => {
    const tones = chordNotes({ root: chord.root, type: chord.type }).map(toChroma)
    const upper = voiceLead(tones, smooth ? previous : undefined)
    previous = upper
    return [bassNote(toChroma(chord.bass ?? chord.root)), ...upper]
  })
}

/** A chord offered for adding: its numeral, and its symbol in the current key. */
export interface PaletteChord {
  readonly numeral: string
  readonly symbol: string
}

/** Whether a scale's third is minor, which decides which parallel key chords are borrowed from. */
function hasMinorThird(scale: Scale): boolean {
  return scale.type.intervals.some((interval) => interval.steps === 2 && interval.semitones === 3)
}

/** Numerals and symbols for chords in the key of `tonic`. */
function describe(chords: readonly (Chord | undefined)[], tonic: Note): PaletteChord[] {
  return chords.flatMap((chord) =>
    chord ? [{ numeral: formatRoman(chordToRoman(chord, tonic)), symbol: formatChord(chord) }] : [],
  )
}

/**
 * The chords offered for adding, in three groups:
 * - In key: the chord on each degree of the scale.
 * - Borrowed: chords of the parallel major or minor (same tonic) that are not
 *   already in the key, the usual source of colour such as iv and bVI in major.
 * - Secondary dominants: the dominant seventh of each major or minor chord in
 *   the key other than the tonic (V7/ii, V7/V, ...), which point at it.
 */
export function paletteChords(scale: Scale, size: number) {
  const { tonic } = scale
  const inKey = describe(diatonicChords(scale, size), tonic)
  const known = new Set(inKey.map((entry) => entry.numeral))

  const parallel: Scale = { tonic, type: hasMinorThird(scale) ? MAJOR : MINOR }
  const borrowed = describe(diatonicChords(parallel, size), tonic).filter((entry) => !known.has(entry.numeral))

  // Targets are the key's triads, so the numeral after the slash stays simple ("V7/ii", not "V7/ii7").
  const secondary = diatonicChords(scale, 3).flatMap((chord, degree) => {
    const target = chord && chordToRoman(chord, tonic)
    if (!target || degree === 0 || chord.type.name === 'diminished') return []
    const numeral = `V7/${formatRoman(target)}`
    const roman = parseRoman(numeral)
    return roman ? [{ numeral, symbol: formatChord(romanToChord(roman, tonic)) }] : []
  })

  return { inKey, borrowed, secondary }
}
