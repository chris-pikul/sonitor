/**
 * Guitar tunings: which note each string sounds when played open.
 *
 * A tuning is a list of notes with octaves, lowest string first, so a
 * standard six-string guitar is E2 A2 D3 G3 B3 E4. The note at any fret is
 * the open note raised by one semitone per fret, which makes the whole
 * fretboard a matter of adding numbers to `toMidi` of each string.
 *
 * Tunings are written as text (`"E2 A2 D3 G3 B3 E4"`) wherever they need to
 * be stored, because that is what a guitarist would write and it is plain JSON.
 */

import { formatNote, midiToNote, parseNote, pitchClass, toMidi } from './note.ts'
import type { Note } from './note.ts'
import { strict } from './util.ts'

/** Open string notes, lowest string first. */
export type GuitarTuning = readonly Note[]

/** Fewest and most strings a tuning may have. */
export const MIN_STRINGS = 4
export const MAX_STRINGS = 9

/** Reads a tuning such as `"E2 A2 D3 G3 B3 E4"`. Every note needs an octave. */
export function parseGuitarTuning(text: string): GuitarTuning | undefined {
  const notes = text.trim().split(/\s+/).map(parseNote)
  if (notes.length < MIN_STRINGS || notes.length > MAX_STRINGS) return undefined
  if (notes.some((note) => note === undefined || note.octave === undefined)) return undefined
  return notes as Note[]
}

/** Strict `parseGuitarTuning`: throws instead of returning `undefined`. */
export const toGuitarTuning = strict(parseGuitarTuning, 'guitar tuning')

/** Writes a tuning with octaves, for storing: `"E2 A2 D3 G3 B3 E4"`. */
export function formatGuitarTuning(tuning: GuitarTuning): string {
  return tuning.map((note) => formatNote(note)).join(' ')
}

/** Writes a tuning without octaves, the way guitarists name one: `"E A D G B E"`. */
export function formatTuningName(tuning: GuitarTuning): string {
  return tuning.map((note) => formatNote(pitchClass(note))).join(' ')
}

/** MIDI number of the note at `fret` on a string (fret 0 is the open string). */
export function fretMidi(open: Note, fret: number): number {
  return toMidi(open) + fret
}

/** A named tuning. */
export interface NamedGuitarTuning {
  readonly name: string
  /** The tuning as stored: notes with octaves, lowest string first. */
  readonly notes: string
}

/** Tunings in common use. The first is the default. */
export const GUITAR_TUNINGS: readonly NamedGuitarTuning[] = [
  { name: 'Standard', notes: 'E2 A2 D3 G3 B3 E4' },
  { name: 'Drop D', notes: 'D2 A2 D3 G3 B3 E4' },
  { name: 'Half step down', notes: 'Eb2 Ab2 Db3 Gb3 Bb3 Eb4' },
  { name: 'Whole step down', notes: 'D2 G2 C3 F3 A3 D4' },
  { name: 'Drop C#', notes: 'C#2 G#2 C#3 F#3 A#3 D#4' },
  { name: 'Drop C', notes: 'C2 G2 C3 F3 A3 D4' },
  { name: 'DADGAD', notes: 'D2 A2 D3 G3 A3 D4' },
  { name: 'Open D', notes: 'D2 A2 D3 F#3 A3 D4' },
  { name: 'Open G', notes: 'D2 G2 D3 G3 B3 D4' },
  { name: 'Open E', notes: 'E2 B2 E3 G#3 B3 E4' },
  { name: 'All fourths', notes: 'E2 A2 D3 G3 C4 F4' },
  { name: 'Seven string', notes: 'B1 E2 A2 D3 G3 B3 E4' },
  { name: 'Eight string', notes: 'F#1 B1 E2 A2 D3 G3 B3 E4' },
  { name: 'Bass', notes: 'E1 A1 D2 G2' },
  { name: 'Five string bass', notes: 'B0 E1 A1 D2 G2' },
]

/** The default tuning, standard six-string. */
export const STANDARD_GUITAR_TUNING = GUITAR_TUNINGS[0].notes

// ---------------------------------------------------------------------------
// Editing
// ---------------------------------------------------------------------------

/** Lowest and highest open string notes accepted (A0 and E5, as MIDI numbers). */
export const MIN_STRING_MIDI = 21
export const MAX_STRING_MIDI = 76

/** Semitones between a new string and its neighbour: a fourth, as between most guitar strings. */
const NEW_STRING_INTERVAL = 5

/**
 * Names a MIDI number for a string, keeping the accidental style of the note
 * it replaces: a string tuned to Eb stays in flats when nudged.
 */
function respell(midi: number, like: Note): Note {
  return midiToNote(midi, like.alter < 0 ? 'flat' : 'sharp')
}

/**
 * Raises (or lowers, with a negative number) one string by some semitones.
 * The tuning comes back unchanged if the string would leave the accepted range.
 */
export function retuneString(tuning: GuitarTuning, string: number, semitones: number): GuitarTuning {
  const midi = toMidi(tuning[string]) + semitones
  if (midi < MIN_STRING_MIDI || midi > MAX_STRING_MIDI) return tuning
  return tuning.map((note, index) => (index === string ? respell(midi, note) : note))
}

/**
 * Adds a string a fourth below the lowest, the way a seven-string guitar
 * adds a low B. If that would be too low, the string goes a fourth above the
 * highest instead. Unchanged at the string limit, or with no room either way.
 */
export function addString(tuning: GuitarTuning): GuitarTuning {
  if (tuning.length >= MAX_STRINGS) return tuning
  const lowest = tuning[0]
  const below = toMidi(lowest) - NEW_STRING_INTERVAL
  if (below >= MIN_STRING_MIDI) return [respell(below, lowest), ...tuning]
  const highest = tuning[tuning.length - 1]
  const above = toMidi(highest) + NEW_STRING_INTERVAL
  return above <= MAX_STRING_MIDI ? [...tuning, respell(above, highest)] : tuning
}

/** Removes the lowest string. Unchanged at the string limit. */
export function removeString(tuning: GuitarTuning): GuitarTuning {
  return tuning.length <= MIN_STRINGS ? tuning : tuning.slice(1)
}
