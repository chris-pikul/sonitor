/**
 * The key finder: pick the notes of a tune on the keyboard and see which keys
 * or scales contain them, then choose one to make it the working scale.
 *
 * It is a popover rather than a permanent panel because it is used once, to
 * get a scale set, and then put away. It floats over the work area and leaves
 * the keyboard uncovered, since the keyboard is how notes are picked.
 */

import { useEffect, useState } from 'react'
import { IconButton, Toggle } from '../../components/controls.tsx'
import { Select } from '../../components/dropdown.tsx'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import { ui } from '../../state/ui.ts'
import { chromaToNote, formatNote, formatScale } from '../../theory/index.ts'
import { SCOPES, findKeys } from './search.ts'
import type { FinderScope } from './search.ts'
import './finder.css'

/** Search scopes, each showing how many scale types it covers. */
const SCOPE_ITEMS = (Object.keys(SCOPES) as FinderScope[]).map((value) => ({
  value,
  label: SCOPES[value].label,
  detail: `${SCOPES[value].types.length}`,
}))

/** Opens and closes the finder. Opening it puts the keyboard in selecting mode. */
export function KeyFinderButton() {
  const open = useStore(session, (state) => state.selecting)
  return (
    <Toggle
      pressed={open}
      onChange={(value) => {
        session.set({ selecting: value })
        // One overlay at a time: the key finder and the launcher share the corner.
        if (value) ui.set({ launcherOpen: false })
      }}
      description="Find the key from notes picked on the keyboard"
    >
      Find key
    </Toggle>
  )
}

export function KeyFinder() {
  const open = useStore(session, (state) => state.selecting)
  const selection = useStore(session, (state) => state.selection)
  const current = useStore(session, (state) => state.scale)
  const [scope, setScope] = useState<FinderScope>('keys')

  // Escape puts the finder away, as it would any popover.
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') session.set({ selecting: false })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  if (!open) return null

  const matches = findKeys(selection, scope)
  const currentName = current && formatScale(current)

  return (
    <section className="finder" aria-label="Key finder">
      <header className="finder-header">
        <h2 className="finder-title">Find key</h2>
        <Select label="Search in" value={scope} items={SCOPE_ITEMS} onChange={setScope} />
        <button
          type="button"
          className="button"
          disabled={selection.length === 0}
          onClick={() => session.set({ selection: [] })}
        >
          Clear
        </button>
        <IconButton icon="close" label="Close (Esc)" onClick={() => session.set({ selecting: false })} />
      </header>

      <p className="finder-notes" aria-live="polite">
        {selection.length > 0
          ? selection.map((chroma) => formatNote(chromaToNote(chroma))).join(' ')
          : 'Play or click the notes you know. Press a note again to remove it.'}
      </p>

      {selection.length > 0 && (
        <>
          <p className="finder-count">
            {matches.length === 0
              ? 'No scale here contains all of these notes.'
              : `${matches.length} fit. Choose one to set the scale.`}
          </p>
          <ul className="finder-results">
            {matches.map((scale) => {
              const name = formatScale(scale)
              return (
                <li key={name}>
                  {/*
                    Choosing a result sets the scale and closes the finder. The keyboard does not
                    show a scale while notes are being picked, so closing is what reveals the choice.
                  */}
                  <button
                    type="button"
                    className="button"
                    aria-pressed={name === currentName}
                    onClick={() => session.set({ scale, selecting: false })}
                  >
                    {name}
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
