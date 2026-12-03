/**
 * Transient interface state that more than one component needs: which
 * overlays are open. Not saved, and not musical context (that is session.ts).
 */

import { createStore } from '../lib/store.ts'

export interface Ui {
  /** Whether the tool launcher (the catalog of tools) is showing. */
  readonly launcherOpen: boolean
  /** Whether the command palette is showing. */
  readonly paletteOpen: boolean
}

export const ui = createStore<Ui>({
  launcherOpen: false,
  paletteOpen: false,
})
