/**
 * The chord reference's search text, kept outside the component so other
 * tools (the command palette) can look a chord up in it.
 */

import { createStore } from '../../lib/store.ts'
import { settings } from '../../state/settings.ts'

export const chordSearch = createStore({ query: '' })

/** Shows a chord (or any search text) in the reference, pulling the dock open. */
export function lookUpChord(text: string): void {
  chordSearch.set({ query: text })
  settings.set({ chordDockOpen: true })
}
