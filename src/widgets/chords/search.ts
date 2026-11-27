/**
 * The chord reference's search: turns whatever was typed into a root (when
 * one was given) and the chord types that match. Pure functions over the
 * theory library.
 *
 * Accepted, in the order they are tried:
 * 1. A full chord symbol with a root, such as "Cm7b5", "F#maj7/A", "Bb6/9".
 *    The root and any bass note are taken from it.
 * 2. A symbol on its own, such as "m7b5", "maj7", "°7", "sus".
 * 3. Words from a chord's name or the start of any of its symbols, such as
 *    "half diminished", "dominant", "sharp eleven", "maj". Hyphens and case
 *    do not matter, and every word must appear.
 */

import { CHORD_TYPES, findChordType, parseChord } from '../../theory/index.ts'
import type { ChordType, Note } from '../../theory/index.ts'

export interface ChordSearch {
  /** The root, when the text began with one ("C" in "Cm7"). */
  readonly root?: Note
  /** The bass of a slash chord, when the text gave one. */
  readonly bass?: Note
  /** Matching chord types, best first. Every type when the text is empty. */
  readonly types: readonly ChordType[]
}

/** Lower case, with hyphens read as spaces, so "half-diminished" and "Half diminished" match. */
function normalise(text: string): string {
  return text.toLowerCase().replace(/-/g, ' ').trim()
}

export function searchChords(text: string): ChordSearch {
  const query = text.trim()
  if (query === '') return { types: CHORD_TYPES }

  // 1. A complete chord symbol.
  const chord = parseChord(query)
  if (chord) return { root: chord.root, bass: chord.bass, types: [chord.type] }

  // 2. An exact symbol. Others that start with it follow, since "m7" may
  // well be on the way to "m7b5".
  const exact = findChordType(query)

  // 3. Words.
  const words = normalise(query).split(/\s+/)
  const matches = CHORD_TYPES.filter((type) => {
    const name = normalise(type.name)
    const symbols = type.symbols.map(normalise)
    return words.every((word) => name.includes(word) || symbols.some((symbol) => symbol.startsWith(word)))
  })

  const types = exact ? [exact, ...matches.filter((type) => type !== exact)] : matches
  return { types }
}
