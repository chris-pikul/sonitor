/**
 * The key finder's search: which scales contain a set of picked notes, and in
 * what order to offer them. Pure functions over the theory library.
 */

import { MAJOR, MINOR, SCALE_TYPES, chromaToNote, findScales, toChroma, toScaleType } from '../../theory/index.ts'
import type { Scale, ScaleType } from '../../theory/index.ts'

/** How wide to search. */
export type FinderScope = 'keys' | 'modes' | 'all'

/** The scale types each scope searches, and its name in the UI. */
export const SCOPES: Record<FinderScope, { readonly label: string; readonly types: readonly ScaleType[] }> = {
  keys: { label: 'Major / minor', types: [MAJOR, MINOR] },
  modes: {
    label: 'Modes',
    types: ['major', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'minor', 'locrian'].map(toScaleType),
  },
  all: { label: 'All scales', types: SCALE_TYPES },
}

/**
 * The scales in `scope` that contain every picked pitch class, best guesses
 * first:
 *
 * 1. Scales that are exactly the picked notes, with none left over.
 * 2. Scales whose tonic is one of the picked notes. A melody or progression
 *    nearly always touches its tonic, so these are the likelier answers.
 * 3. Everything else that fits.
 *
 * Within each group the order is by tonic, upward from C. Nothing picked
 * gives no results (rather than every scale there is).
 */
export function findKeys(chromas: readonly number[], scope: FinderScope): Scale[] {
  if (chromas.length === 0) return []
  const picked = new Set(chromas)

  const rank = (scale: Scale) => {
    if (scale.type.intervals.length === picked.size) return 0 // every scale note is picked
    return picked.has(toChroma(scale.tonic)) ? 1 : 2
  }

  // Only pitch matters to the search, so any spelling of the notes will do.
  const notes = chromas.map((chroma) => chromaToNote(chroma))
  // `sort` is stable, so equal ranks keep the order `findScales` returned.
  return findScales(notes, SCOPES[scope].types).sort((a, b) => rank(a) - rank(b))
}
