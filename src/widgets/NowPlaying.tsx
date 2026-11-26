/**
 * Shows what is being held on the keyboard: the note names, and the chords
 * those notes could be. A small first consumer of the session's held notes,
 * and a check that input, state, and the theory library are joined up.
 */

import { useStore } from '../lib/store.ts'
import { session } from '../state/session.ts'
import { formatChord, formatNote, identifyChords, spellInScale } from '../theory/index.ts'

export function NowPlaying() {
  const held = useStore(session, (state) => state.held)
  const scale = useStore(session, (state) => state.scale)

  // Spell the notes the way the selected scale does, so the chord names
  // follow suit (Bb major in F, not A# major).
  const notes = held.map((midi) => spellInScale(midi, scale))
  const chords = identifyChords(notes)

  return (
    <dl className="now-playing" aria-live="polite">
      <dt>Notes</dt>
      <dd>{notes.length > 0 ? notes.map((note) => formatNote(note)).join(' ') : '-'}</dd>
      <dt>Chord</dt>
      <dd>{chords.length > 0 ? chords.map((chord) => formatChord(chord)).join('  ') : '-'}</dd>
    </dl>
  )
}
