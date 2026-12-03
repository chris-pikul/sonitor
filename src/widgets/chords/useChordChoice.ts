/**
 * The chord a one-chord tool works on (see ChordField.tsx): the typed one,
 * else the chord marked on the instruments, else a fallback.
 */

import { useState } from 'react'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import { parseChord, toChord } from '../../theory/index.ts'
import type { Chord } from '../../theory/index.ts'

export type ChordSource = 'typed' | 'marked' | 'default' | 'invalid'

export interface ChordChoice {
  readonly query: string
  readonly setQuery: (text: string) => void
  readonly chord: Chord
  readonly source: ChordSource
}

/** The chord a tool should show: the typed one, else the marked one, else `fallback`. */
export function useChordChoice(fallback: string): ChordChoice {
  const [query, setQuery] = useState('')
  const marked = useStore(session, (state) => state.chord)
  const typed = query.trim() ? parseChord(query) : undefined
  if (typed) return { query, setQuery, chord: typed, source: 'typed' }
  const source: ChordSource = query.trim() ? 'invalid' : marked ? 'marked' : 'default'
  return { query, setQuery, chord: marked ?? toChord(fallback), source }
}
