/**
 * The shared musical context: the one piece of state every widget reads and
 * writes, which is what connects them. Choosing a scale anywhere dims the
 * keyboard's out-of-scale keys; notes played on the keyboard are available to
 * a key finder or chord namer.
 *
 * Nothing here is saved between visits. User preferences live in settings.ts.
 */

import { createStore } from '../lib/store.ts'
import { STANDARD_TUNING } from '../theory/index.ts'
import type { Chord, Scale, Tuning } from '../theory/index.ts'

export interface Session {
  /** The key or scale being worked in. Widgets highlight it; `undefined` means none. */
  readonly scale: Scale | undefined
  /** A chord to point out, for example the one hovered in a chord list. */
  readonly chord: Chord | undefined
  /** Reference pitch and temperament used for every sound the app makes. */
  readonly tuning: Tuning
  /**
   * MIDI numbers of the notes currently held down, lowest first, from every
   * input (pointer, computer keyboard, MIDI controller). Written only by
   * input/player.ts.
   */
  readonly held: readonly number[]
  /**
   * MIDI number of the note played most recently, from any input. Unlike
   * `held` it stays after the note is released. `undefined` until a note has
   * been played. Written only by input/player.ts.
   */
  readonly lastNote: number | undefined
  /**
   * Whether the keyboard is in selecting mode. While it is, each note played
   * from any input toggles its pitch class in `selection` instead of just
   * sounding and passing. Tools that collect notes (the key finder) turn it on.
   */
  readonly selecting: boolean
  /**
   * Pitch classes (0 is C) picked in selecting mode, lowest first. It is kept
   * when selecting is switched off, so a tool can be closed and reopened.
   */
  readonly selection: readonly number[]
}

export const session = createStore<Session>({
  scale: undefined,
  chord: undefined,
  tuning: STANDARD_TUNING,
  held: [],
  lastNote: undefined,
  selecting: false,
  selection: [],
})

/** Adds a pitch class to the selection, or removes it if it is already there. */
export function toggleSelection(chroma: number): void {
  const { selection } = session.get()
  const next = selection.includes(chroma) ? selection.filter((other) => other !== chroma) : [...selection, chroma]
  session.set({ selection: next.sort((a, b) => a - b) })
}
