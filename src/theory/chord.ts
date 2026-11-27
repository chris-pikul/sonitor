/**
 * Chords: the lookup dictionary, symbol parsing, and chord identification.
 *
 * A chord type is a named list of intervals above a root, exactly like a
 * scale type. Everything else here is either reading and writing chord
 * symbols or matching a set of notes back to a type.
 */

import { subtractIntervals, toIntervals, transpose } from './interval.ts'
import type { Interval } from './interval.ts'
import { chromaMask, formatNote, parseNote, pitchClass, rotateMask, toChroma } from './note.ts'
import type { AccidentalStyle, Note } from './note.ts'
import { strict } from './util.ts'

export interface ChordType {
  readonly name: string
  /** Symbols written after the root. The first is used for display. */
  readonly symbols: readonly string[]
  /** Intervals above the root, starting with P1. */
  readonly intervals: readonly Interval[]
}

/** A chord type on a root, optionally over a different bass note (a slash chord). */
export interface Chord {
  readonly root: Note
  readonly type: ChordType
  readonly bass?: Note
}

// ---------------------------------------------------------------------------
// The chord table
// ---------------------------------------------------------------------------

/**
 * Each row is a name, its symbols, and its intervals.
 *
 * Symbols are case sensitive where it matters (`M7` is major seventh, `m7` is
 * minor seventh). Every type must have a distinct pitch content, because
 * chords are identified by it; the tests enforce that.
 */
const TABLE: readonly (readonly [name: string, symbols: readonly string[], intervals: string])[] = [
  // Triads and other three note (or smaller) chords.
  ['major', ['', 'M', 'maj'], 'P1 M3 P5'],
  ['minor', ['m', 'min', '-'], 'P1 m3 P5'],
  ['diminished', ['dim', '°', 'o'], 'P1 m3 d5'],
  ['augmented', ['aug', '+'], 'P1 M3 A5'],
  ['suspended second', ['sus2'], 'P1 M2 P5'],
  ['suspended fourth', ['sus4', 'sus'], 'P1 P4 P5'],
  ['power', ['5'], 'P1 P5'],

  // Sixths.
  ['major sixth', ['6', 'M6', 'maj6'], 'P1 M3 P5 M6'],
  ['minor sixth', ['m6', 'min6', '-6'], 'P1 m3 P5 M6'],
  ['six-nine', ['6/9', '69'], 'P1 M3 P5 M6 M9'],

  // Sevenths.
  ['dominant seventh', ['7', 'dom7'], 'P1 M3 P5 m7'],
  ['major seventh', ['maj7', 'M7', 'Δ', 'Δ7'], 'P1 M3 P5 M7'],
  ['minor seventh', ['m7', 'min7', '-7'], 'P1 m3 P5 m7'],
  ['minor-major seventh', ['mMaj7', 'mM7', 'm(maj7)', '-Δ7'], 'P1 m3 P5 M7'],
  ['diminished seventh', ['dim7', '°7', 'o7'], 'P1 m3 d5 d7'],
  ['half-diminished seventh', ['m7b5', 'ø7', 'ø', 'min7b5', '-7b5'], 'P1 m3 d5 m7'],
  ['augmented seventh', ['7#5', 'aug7', '+7'], 'P1 M3 A5 m7'],
  ['augmented major seventh', ['maj7#5', 'M7#5', '+maj7', 'augmaj7'], 'P1 M3 A5 M7'],
  ['dominant seventh flat five', ['7b5'], 'P1 M3 d5 m7'],
  ['dominant seventh suspended fourth', ['7sus4', '7sus'], 'P1 P4 P5 m7'],

  // Added tones and extensions.
  ['add nine', ['add9'], 'P1 M3 P5 M9'],
  ['minor add nine', ['madd9', 'm(add9)'], 'P1 m3 P5 M9'],
  ['dominant ninth', ['9'], 'P1 M3 P5 m7 M9'],
  ['major ninth', ['maj9', 'M9', 'Δ9'], 'P1 M3 P5 M7 M9'],
  ['minor ninth', ['m9', 'min9', '-9'], 'P1 m3 P5 m7 M9'],
  ['dominant eleventh', ['11'], 'P1 M3 P5 m7 M9 P11'],
  ['minor eleventh', ['m11', 'min11', '-11'], 'P1 m3 P5 m7 M9 P11'],
  ['dominant thirteenth', ['13'], 'P1 M3 P5 m7 M9 M13'],
  ['major thirteenth', ['maj13', 'M13', 'Δ13'], 'P1 M3 P5 M7 M9 M13'],
  ['minor thirteenth', ['m13', 'min13', '-13'], 'P1 m3 P5 m7 M9 M13'],

  // Altered dominants and lydian colour.
  ['dominant seventh flat nine', ['7b9'], 'P1 M3 P5 m7 m9'],
  ['dominant seventh sharp nine', ['7#9'], 'P1 M3 P5 m7 A9'],
  ['dominant seventh sharp eleven', ['7#11'], 'P1 M3 P5 m7 A11'],
  ['dominant seventh flat thirteen', ['7b13'], 'P1 M3 P5 m7 m13'],
  ['major seventh sharp eleven', ['maj7#11', 'M7#11', 'Δ#11'], 'P1 M3 P5 M7 A11'],
]

/** Every known chord type, in table order. */
export const CHORD_TYPES: readonly ChordType[] = TABLE.map(([name, symbols, intervals]) => ({
  name,
  symbols,
  intervals: toIntervals(intervals),
}))

/** Chord types by exact symbol. */
const BY_SYMBOL = new Map(CHORD_TYPES.flatMap((type) => type.symbols.map((symbol) => [symbol, type] as const)))

/**
 * Chord types by lower cased symbol, so `CMaj7` and `Csus4` typed in any
 * case still resolve. Symbols that are already lower case are entered first
 * and never overwritten, which keeps `m7` meaning minor seventh even though
 * `M7` lower cases to the same text.
 */
const BY_FOLDED = new Map<string, ChordType>()
for (const lowerCaseFirst of [true, false]) {
  for (const type of CHORD_TYPES) {
    for (const symbol of type.symbols) {
      const folded = symbol.toLowerCase()
      if ((symbol === folded) === lowerCaseFirst && !BY_FOLDED.has(folded)) BY_FOLDED.set(folded, type)
    }
  }
}

/** Pitch content of a list of intervals, relative to the root. */
function intervalMask(intervals: readonly Interval[]): number {
  return chromaMask(intervals.map((interval) => interval.semitones))
}

/** Chord types by pitch content. */
const BY_MASK = new Map(CHORD_TYPES.map((type) => [intervalMask(type.intervals), type]))

/**
 * Looks up a chord type by its symbol (the part after the root), such as
 * `"m7b5"` or `""` for major. An exact match wins; otherwise case is ignored.
 */
export function findChordType(symbol: string): ChordType | undefined {
  return BY_SYMBOL.get(symbol) ?? BY_FOLDED.get(symbol.toLowerCase())
}

/**
 * Names the chord type formed by a set of intervals above a root. Octaves,
 * order, and spelling are ignored, so a M9 and a M2 are the same tone.
 */
export function chordTypeOf(intervals: readonly Interval[]): ChordType | undefined {
  return BY_MASK.get(intervalMask(intervals))
}

// ---------------------------------------------------------------------------
// Chords
// ---------------------------------------------------------------------------

/**
 * Splits a symbol into root and the rest. The root must be an upper case
 * letter here (unlike `parseNote`) so that words such as "dim" or "add9" are
 * never mistaken for a chord on D or A.
 */
const CHORD_PATTERN = /^([A-G][#♯b♭𝄪𝄫]*)(.*)$/u

/**
 * Reads a chord symbol such as `"C#m7b5"`, `"Bbmaj7/D"`, or `"F6/9"`.
 *
 * A trailing `/X` is a bass note only when X is a note name, which is how
 * `"F6/9"` (a chord type) and `"F6/A"` (a slash chord) are told apart.
 */
export function parseChord(text: string): Chord | undefined {
  const match = CHORD_PATTERN.exec(text.trim())
  if (!match) return undefined
  const [, rootText, rest] = match

  const slash = rest.lastIndexOf('/')
  const bass = slash < 0 ? undefined : parseNote(rest.slice(slash + 1))
  const symbol = bass ? rest.slice(0, slash) : rest

  const root = parseNote(rootText)
  const type = findChordType(symbol)
  return root && type ? { root, type, bass } : undefined
}

/** Strict `parseChord`: throws instead of returning `undefined`. */
export const toChord = strict(parseChord, 'chord')

/**
 * Writes a chord symbol using the type's first symbol: `"Bbmaj7/D"`.
 * Octaves are left out, since a symbol names pitch classes, not a voicing.
 */
export function formatChord(chord: Chord, style: AccidentalStyle = 'ascii'): string {
  const name = (note: Note) => formatNote(pitchClass(note), style)
  const bass = chord.bass ? `/${name(chord.bass)}` : ''
  return `${name(chord.root)}${chord.type.symbols[0]}${bass}`
}

/**
 * The notes of a chord, correctly spelled, in root position. For a slash
 * chord the bass comes first and is not repeated above it. Give the root an
 * octave to get notes that can be played back.
 */
export function chordNotes(chord: Chord): Note[] {
  const tones = chord.type.intervals.map((interval) => transpose(chord.root, interval))
  const { bass } = chord
  if (!bass) return tones
  return [bass, ...tones.filter((tone) => toChroma(tone) !== toChroma(bass))]
}

/**
 * Names the chords a set of notes could be. Each note is tried as the root;
 * the first note is taken as the bass, so inversions come back as slash
 * chords. Root position readings are listed first.
 *
 * `identifyChords` of C E G A gives C6 and then Am7/C: both are right, and
 * which one is meant depends on context the notes alone do not carry.
 */
export function identifyChords(notes: readonly Note[]): Chord[] {
  if (notes.length === 0) return []
  const mask = chromaMask(notes.map(toChroma))
  const bass = notes[0]
  const tried = new Set<number>()
  const chords: Chord[] = []

  for (const root of notes) {
    const chroma = toChroma(root)
    if (tried.has(chroma)) continue // the same pitch in another octave
    tried.add(chroma)

    // Shift the notes down so this root sits at bit 0, then look the shape up.
    const type = BY_MASK.get(rotateMask(mask, -chroma))
    if (!type) continue
    const inverted = chroma !== toChroma(bass)
    chords.push({ root, type, bass: inverted ? bass : undefined })
  }

  // Stable sort: root position (no bass) ahead of inversions.
  return chords.sort((a, b) => Number(a.bass !== undefined) - Number(b.bass !== undefined))
}

// ---------------------------------------------------------------------------
// Structure
// ---------------------------------------------------------------------------

/**
 * The intervals between neighbouring tones of a chord type, stacked from the
 * root upward: a dominant seventh is M3 m3 m3, a ninth adds M3. This is the
 * "stack of thirds" a chord is usually explained as, and shows at a glance
 * where it departs from one (a sus4 starts with a P4).
 */
export function stackedIntervals(type: ChordType): Interval[] {
  const ascending = [...type.intervals].sort((a, b) => a.semitones - b.semitones)
  return ascending.slice(1).map((interval, index) => subtractIntervals(interval, ascending[index]))
}

/**
 * The inversions of a chord: the same chord over each of its other tones as
 * the bass, in order (first inversion has the third in the bass, and so on).
 * C major gives C/E and C/G.
 */
export function chordInversions(chord: Chord): Chord[] {
  const root = { letter: chord.root.letter, alter: chord.root.alter }
  return chord.type.intervals.slice(1).map((interval) => {
    const tone = transpose(root, interval)
    return { root: chord.root, type: chord.type, bass: { letter: tone.letter, alter: tone.alter } }
  })
}
