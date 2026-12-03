/**
 * A chord entry field for tools that work on one chord (chord-scales, guitar
 * shapes). Type a symbol, or leave it empty to follow the chord marked on the
 * instruments (by the progression, the scale panel or the chord reference),
 * so the tool keeps up with whatever else is going on.
 *
 * `useChordChoice` (useChordChoice.ts) holds the text and works out which
 * chord is meant; `ChordField` draws the field with a line saying where the
 * chord came from.
 */

import { formatChord } from '../../theory/index.ts'
import type { Chord } from '../../theory/index.ts'
import type { ChordChoice, ChordSource } from './useChordChoice.ts'

const NOTES: Record<ChordSource, (chord: Chord) => string> = {
  typed: () => '',
  marked: (chord) => `Following the chord marked on the instruments: ${formatChord(chord)}. Type to choose another.`,
  default: (chord) => `Showing ${formatChord(chord)}. Type a chord, or mark one elsewhere and it follows.`,
  invalid: (chord) => `Not a chord symbol; still showing ${formatChord(chord)}.`,
}

export function ChordField({ choice, label }: { readonly choice: ChordChoice; readonly label: string }) {
  const note = NOTES[choice.source](choice.chord)
  return (
    <div className="chord-field">
      <input
        className="text-input"
        type="search"
        aria-label={label}
        aria-invalid={choice.source === 'invalid'}
        placeholder="Chord: G7, Cmaj7, F#m7b5, C/G"
        value={choice.query}
        onChange={(event) => choice.setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') choice.setQuery('')
        }}
      />
      {note && <p className="panel-subline chord-field-note">{note}</p>}
    </div>
  )
}
