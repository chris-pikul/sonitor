/**
 * Reharmonization: other chords that could stand in for, or lead into, a
 * chord in a key. Every suggestion is a list of chords and says whether it
 * replaces the chord or goes before it, with a short reason.
 *
 * The suggestions are the standard moves:
 * - Relative substitutes: chords of the key that share most of their notes
 *   (I for iii or vi, IV for ii, V for vii°).
 * - Colour: the same root with sevenths and added tones that stay in the key.
 * - Borrowed: the chord on the same degree of the parallel major or minor.
 * - Tritone substitute: a dominant seventh's twin a tritone away, which shares
 *   its third and seventh and slides down by half step into the target.
 * - Approaches placed before the chord: its secondary dominant, a ii–V into
 *   it, and a diminished seventh a half step below.
 */

import { chordNotes, findChordType } from './chord.ts'
import type { Chord, ChordType } from './chord.ts'
import { toInterval, transpose } from './interval.ts'
import { diatonicChords } from './key.ts'
import { toChroma } from './note.ts'
import { MAJOR, MINOR, scaleNotes } from './scale.ts'
import type { Scale } from './scale.ts'

export type ReharmKind = 'relative' | 'colour' | 'borrowed' | 'tritone' | 'approach'

export interface Reharm {
  readonly kind: ReharmKind
  /** Whether the chords take the original's place, or go just before it. */
  readonly placement: 'replace' | 'before'
  readonly chords: readonly Chord[]
  /** One line on why it works. */
  readonly reason: string
}

const type = (symbol: string): ChordType => findChordType(symbol)!

const DOMINANT_7 = type('7')
const MINOR_7 = type('m7')
const DIMINISHED_7 = type('dim7')

/** Types that act as dominants (a major third and minor seventh above the root). */
function isDominant(chordType: ChordType): boolean {
  const semitones = chordType.intervals.map((interval) => interval.semitones % 12)
  return semitones.includes(4) && semitones.includes(10)
}

const chromas = (chord: Chord) => new Set(chordNotes(chord).map(toChroma))
const same = (a: Chord, b: Chord) => toChroma(a.root) === toChroma(b.root) && a.type === b.type

/** How many pitch classes two chords share. */
function shared(a: Chord, b: Chord): number {
  const other = chromas(b)
  return [...chromas(a)].filter((chroma) => other.has(chroma)).length
}

/** Whether the parallel key is minor: borrowing goes from major to minor and back. */
function parallelOf(scale: Scale): Scale {
  const minorThird = scale.type.intervals.some((interval) => interval.steps === 2 && interval.semitones === 3)
  return { tonic: scale.tonic, type: minorThird ? MAJOR : MINOR }
}

/** Extensions offered as colour, by the triad they extend. */
const COLOURS: Record<string, readonly string[]> = {
  major: ['maj7', '6', 'add9', 'maj9', '6/9', '7', 'sus2', 'sus4'],
  minor: ['m7', 'm9', 'madd9', 'm6', 'm11'],
  diminished: ['m7b5', 'dim7'],
  'dominant seventh': ['9', '13', '7sus4', '7b9', '7#9', '7b13'],
  'major seventh': ['maj9', '6/9', 'maj7#11'],
  'minor seventh': ['m9', 'm11'],
}

/**
 * Suggestions for `chord` in `scale` (a seven-note scale). `size` is how big
 * the key's own chords are taken to be (3 for triads, 4 for sevenths).
 */
export function reharmonize(chord: Chord, scale: Scale, size = 3): Reharm[] {
  const inKey = new Set(scaleNotes(scale).map(toChroma))
  const fitsKey = (candidate: Chord) => [...chromas(candidate)].every((chroma) => inKey.has(chroma))
  const toneCount = chromas(chord).size
  // Compare like with like: triads against triads, sevenths against sevenths.
  const relativeSize = Math.min(4, Math.max(size, toneCount))
  const keyChords = diatonicChords(scale, relativeSize).filter((entry): entry is Chord => entry !== undefined)
  const results: Reharm[] = []

  // Relative substitutes: in-key chords sharing all but one note.
  for (const candidate of keyChords) {
    if (toChroma(candidate.root) === toChroma(chord.root)) continue
    if (shared(candidate, chord) >= Math.min(toneCount, chromas(candidate).size) - 1 && shared(candidate, chord) >= 2) {
      results.push({
        kind: 'relative',
        placement: 'replace',
        chords: [candidate],
        reason: `Shares ${shared(candidate, chord)} notes with it, so it keeps the melody but changes the colour.`,
      })
    }
  }

  // Colour: same root, richer types, staying in the key (the altered dominant colours are always offered).
  for (const symbol of COLOURS[chord.type.name] ?? []) {
    const colour: Chord = { root: chord.root, type: type(symbol) }
    if (fitsKey(colour) || isDominant(chord.type)) {
      results.push({ kind: 'colour', placement: 'replace', chords: [colour], reason: 'Same root and function, more colour.' })
    }
  }

  // Borrowed: the chord on the same root in the parallel key, when it differs.
  const parallel = parallelOf(scale)
  for (const candidate of diatonicChords(parallel, size)) {
    if (!candidate || toChroma(candidate.root) !== toChroma(chord.root) || same(candidate, chord)) continue
    if (fitsKey(candidate)) continue
    results.push({
      kind: 'borrowed',
      placement: 'replace',
      chords: [candidate],
      reason: `Borrowed from the parallel ${parallel.type === MINOR ? 'minor' : 'major'}: same degree, darker or brighter.`,
    })
  }

  // Tritone substitute, for dominants.
  if (isDominant(chord.type)) {
    results.push({
      kind: 'tritone',
      placement: 'replace',
      chords: [{ root: transpose(chord.root, toInterval('d5')), type: DOMINANT_7 }],
      reason: 'Same third and seventh, swapped; its root slides down a half step to the next chord.',
    })
  }

  // Approaches into the chord (not into a diminished chord, which does not settle).
  if (chord.type.name !== 'diminished' && chord.type.name !== 'diminished seventh') {
    const dominant = transpose(chord.root, toInterval('P5'))
    results.push({
      kind: 'approach',
      placement: 'before',
      chords: [{ root: dominant, type: DOMINANT_7 }],
      reason: 'Its own dominant (a secondary dominant), which pulls into it.',
    })
    results.push({
      kind: 'approach',
      placement: 'before',
      chords: [
        { root: transpose(chord.root, toInterval('M2')), type: MINOR_7 },
        { root: dominant, type: DOMINANT_7 },
      ],
      reason: 'A ii–V aimed at it: the strongest way to arrive anywhere.',
    })
    results.push({
      kind: 'approach',
      placement: 'before',
      chords: [{ root: transpose(chord.root, toInterval('-m2')), type: DIMINISHED_7 }],
      reason: 'A diminished seventh a half step below, rising into it.',
    })
  }

  return results
}
