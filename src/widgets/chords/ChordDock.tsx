/**
 * The dock at the right of the work area that holds the chord reference.
 *
 * The reference is useful whatever else is open, so it lives beside the
 * modules rather than among them. It collapses to a slim strip with its name
 * written down the side, and pulls back out with one click; the choice is
 * saved. On narrow screens the open dock slides over the modules instead of
 * squeezing them.
 */

import { IconButton } from '../../components/controls.tsx'
import { useStore } from '../../lib/store.ts'
import { settings } from '../../state/settings.ts'
import { ChordReference } from './ChordReference.tsx'

export function ChordDock() {
  const open = useStore(settings, (state) => state.chordDockOpen)

  if (!open) {
    return (
      <aside className="dock is-closed" aria-label="Chord reference (collapsed)">
        <IconButton
          icon="dockOpen"
          label="Show the chord reference"
          onClick={() => settings.set({ chordDockOpen: true })}
        />
        {/* Clicking the name opens it too: the whole strip is the target. */}
        <button
          type="button"
          className="dock-label"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => settings.set({ chordDockOpen: true })}
        >
          Chords
        </button>
      </aside>
    )
  }

  return (
    <aside className="dock" aria-label="Chord reference">
      <ChordReference
        controls={
          <IconButton
            icon="dockClose"
            label="Hide the chord reference"
            onClick={() => settings.set({ chordDockOpen: false })}
          />
        }
      />
    </aside>
  )
}
