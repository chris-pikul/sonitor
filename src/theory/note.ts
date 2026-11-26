/**
 * Notes: the foundation every other theory module builds on.
 *
 * A note is stored the way it is *spelled* (letter + accidental), not as a
 * bare pitch number. F# and Gb sound the same but are different notes: only
 * one of them belongs in D major, and only one of them is the third of D.
 * Keeping the spelling is what lets intervals, scales, and chords come out
 * with the right names. Convert to a number (`toMidi`, `toChroma`) only when
 * the sound is what matters: playback, frequency, or comparing pitch content.
 */

import { mod, strict } from './util.ts'

/** Semitones in an octave. */
export const OCTAVE = 12

/** Letter names in an octave, which is also the size of a diatonic scale. */
export const STEPS = 7

/** Letter names in octave order. Octave numbers change at C, so C is first. */
export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const

export type Letter = (typeof LETTERS)[number]

/** Semitones from C up to each natural letter. This is also the major scale. */
const NATURALS = [0, 2, 4, 5, 7, 9, 11]

export interface Note {
  readonly letter: Letter
  /** Accidental in semitones: 1 is sharp, -1 is flat, 2 is double sharp. */
  readonly alter: number
  /**
   * Scientific octave number (C4 is middle C). Left out for a pitch class,
   * such as the tonic of a key, that has no particular register.
   */
  readonly octave?: number
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

/** How to write accidentals: `ascii` is `#`/`b`, `unicode` is `♯`/`♭`. */
export type AccidentalStyle = 'ascii' | 'unicode'

/** Value in semitones of every accidental symbol accepted as input. */
const ACCIDENTALS: Record<string, number> = { '#': 1, '♯': 1, b: -1, '♭': -1, x: 2, '𝄪': 2, '𝄫': -2 }

/** Letter, any run of accidentals, optional octave: `C`, `f#3`, `Bbb`, `E♭-1`. */
const NOTE_PATTERN = /^([A-Ga-g])([#♯b♭x𝄪𝄫]*)(-?\d+)?$/u

/** Sums a run of accidental symbols: `"##"` is 2, `"b"` is -1, `""` is 0. */
export function parseAccidentals(text: string): number {
  let alter = 0
  // `for...of` walks code points, so the double sharp/flat signs (which are
  // two UTF-16 units each) arrive whole.
  for (const symbol of text) alter += ACCIDENTALS[symbol] ?? 0
  return alter
}

/** Writes an accidental: `formatAccidental(-2)` is `"bb"`. */
export function formatAccidental(alter: number, style: AccidentalStyle = 'ascii'): string {
  const [sharp, flat] = style === 'unicode' ? ['♯', '♭'] : ['#', 'b']
  return (alter > 0 ? sharp : flat).repeat(Math.abs(alter))
}

/**
 * Reads a note name. The letter may be lower case, so `"bb"` is B flat.
 * Returns `undefined` when the text is not a note.
 */
export function parseNote(text: string): Note | undefined {
  const match = NOTE_PATTERN.exec(text.trim())
  if (!match) return undefined
  const [, letter, accidentals, octave] = match
  return {
    letter: letter.toUpperCase() as Letter,
    alter: parseAccidentals(accidentals),
    octave: octave === undefined ? undefined : Number(octave),
  }
}

/** Strict `parseNote`: throws instead of returning `undefined`. */
export const toNote = strict(parseNote, 'note')

/** The same note without its octave: C#4 becomes C#. */
export function pitchClass(note: Note): Note {
  return { letter: note.letter, alter: note.alter }
}

/** Writes a note name: `"C#4"`, or `"C#"` when the note has no octave. */
export function formatNote(note: Note, style: AccidentalStyle = 'ascii'): string {
  return `${note.letter}${formatAccidental(note.alter, style)}${note.octave ?? ''}`
}

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

/**
 * Semitones from C natural in octave 0 up to the natural note at a diatonic
 * position, where a position counts letters: C0 is 0, D0 is 1, C1 is 7.
 *
 * This one function carries the whole-step/half-step layout of the staff, so
 * everything that needs it (MIDI numbers, interval sizes, transposition)
 * calls this instead of repeating the table.
 */
export function naturalSemitones(position: number): number {
  return NATURALS[mod(position, STEPS)] + OCTAVE * Math.floor(position / STEPS)
}

/** Diatonic position of a note (see `naturalSemitones`). No octave counts as octave 0. */
export function toPosition(note: Note): number {
  return LETTERS.indexOf(note.letter) + STEPS * (note.octave ?? 0)
}

/**
 * MIDI note number (C4 is 60, A4 is 69). A note without an octave is placed
 * in octave 4.
 *
 * The octave number belongs to the letter, not the sound: Cb4 is MIDI 59,
 * the same key as B3.
 */
export function toMidi(note: Note): number {
  const octave = note.octave ?? 4
  // MIDI starts at C-1, so octave 0 begins one octave (12) above zero.
  return naturalSemitones(LETTERS.indexOf(note.letter)) + note.alter + OCTAVE * (octave + 1)
}

/** Pitch class from 0 (C) to 11 (B), ignoring octave and spelling. */
export function toChroma(note: Note): number {
  return mod(toMidi(note), OCTAVE)
}

/** Which accidental to use when a number has to be given a name. */
export type Spelling = 'sharp' | 'flat'

/** Default name for each chroma under both spellings. */
const SPELLINGS: Record<Spelling, readonly Note[]> = {
  sharp: 'C C# D D# E F F# G G# A A# B'.split(' ').map(toNote),
  flat: 'C Db D Eb E F Gb G Ab A Bb B'.split(' ').map(toNote),
}

/**
 * Names a chroma (values outside 0-11 wrap). A number carries no spelling, so
 * the result is only a default; in a musical context prefer building notes
 * from a scale or chord, which spells them correctly.
 */
export function chromaToNote(chroma: number, spelling: Spelling = 'sharp'): Note {
  return SPELLINGS[spelling][mod(chroma, OCTAVE)]
}

/** Names a MIDI note number, including its octave. */
export function midiToNote(midi: number, spelling: Spelling = 'sharp'): Note {
  return { ...chromaToNote(midi, spelling), octave: Math.floor(midi / OCTAVE) - 1 }
}

/**
 * Gives a MIDI number a chosen spelling: `spellMidi(61, Db)` is Db4. The
 * octave is worked out so the result sounds at `midi`, which matters at the
 * octave boundary (MIDI 60 spelled as B# is B#3, not B#4). `spelling` must be
 * an enharmonic name for that pitch; only its letter and accidental are used.
 */
export function spellMidi(midi: number, spelling: Note): Note {
  // Find the octave of the natural letter once the accidental is undone.
  const natural = midi - spelling.alter
  return { letter: spelling.letter, alter: spelling.alter, octave: Math.floor(natural / OCTAVE) - 1 }
}

// ---------------------------------------------------------------------------
// Chroma masks
// ---------------------------------------------------------------------------

/*
 * A set of pitch classes packs into a 12-bit number: bit 0 is C (or "the
 * root", when the values are intervals), bit 1 is a semitone above, and so on.
 * Masks make "same pitch content?" a number comparison and "is A contained in
 * B?" a single bitwise test, which is what chord and scale lookup run on.
 */

/** All twelve pitch classes. */
const FULL_MASK = (1 << OCTAVE) - 1

/** Builds a mask from semitone values. Octaves and duplicates collapse. */
export function chromaMask(semitones: Iterable<number>): number {
  let mask = 0
  for (const value of semitones) mask |= 1 << mod(value, OCTAVE)
  return mask
}

/** Transposes a mask up by `semitones` (negative for down), wrapping at the octave. */
export function rotateMask(mask: number, semitones: number): number {
  const shift = mod(semitones, OCTAVE)
  return ((mask << shift) | (mask >> (OCTAVE - shift))) & FULL_MASK
}

/** True when every pitch class in `inner` is also in `outer`. */
export function maskContains(outer: number, inner: number): boolean {
  return (inner & ~outer) === 0
}
