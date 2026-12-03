/**
 * Frequency: turning notes into Hz and Hz back into notes.
 *
 * Nothing here assumes A4 = 440 Hz or equal temperament. A `Tuning` supplies
 * the reference pitch and the temperament, and the defaults are only defaults.
 */

import { OCTAVE, toMidi } from './note.ts'
import type { Note } from './note.ts'
import { mod } from './util.ts'

/** MIDI note number of A4, the note a tuning's reference pitch belongs to. */
export const A4_MIDI = 69

/** Cents in an octave. A cent is a hundredth of an equal tempered semitone. */
export const CENTS_PER_OCTAVE = 1200

/**
 * A temperament: the frequency ratio of each of the twelve chromatic degrees
 * above a tonic, starting with 1 for the tonic itself. Octaves are always 2:1.
 */
export type Temperament = readonly number[]

/** Twelve tone equal temperament: every semitone is the same ratio. */
export const EQUAL_TEMPERAMENT: Temperament = Array.from({ length: OCTAVE }, (_, degree) => 2 ** (degree / OCTAVE))

/** Five limit just intonation: small whole number ratios, pure thirds and fifths. */
export const JUST_INTONATION: Temperament = [
  1,
  16 / 15,
  9 / 8,
  6 / 5,
  5 / 4,
  4 / 3,
  45 / 32,
  3 / 2,
  8 / 5,
  5 / 3,
  9 / 5,
  15 / 8,
]

/** Pythagorean tuning: every ratio is built from pure 3:2 fifths. */
export const PYTHAGOREAN: Temperament = [
  1,
  256 / 243,
  9 / 8,
  32 / 27,
  81 / 64,
  4 / 3,
  729 / 512,
  3 / 2,
  128 / 81,
  27 / 16,
  16 / 9,
  243 / 128,
]

/** A temperament with a name to show and an id to store. */
export interface NamedTemperament {
  readonly id: string
  readonly name: string
  /** What sets it apart, in a few words. */
  readonly description: string
  readonly ratios: Temperament
}

/** Every temperament on offer, in menu order. The first is the default. */
export const TEMPERAMENTS: readonly NamedTemperament[] = [
  { id: 'equal', name: 'Equal', description: 'every key alike', ratios: EQUAL_TEMPERAMENT },
  { id: 'just', name: 'Just', description: 'pure thirds and fifths', ratios: JUST_INTONATION },
  { id: 'pythagorean', name: 'Pythagorean', description: 'pure fifths', ratios: PYTHAGOREAN },
]

/** The temperament with the given id, or the default when the id is unknown. */
export function findTemperament(id: string): NamedTemperament {
  return TEMPERAMENTS.find((temperament) => temperament.id === id) ?? TEMPERAMENTS[0]
}

/** A named reference pitch: a frequency for A4 that has been a standard somewhere. */
export interface ReferencePitch {
  readonly name: string
  /** Frequency of A4 in Hz. */
  readonly a4: number
}

/** Reference pitches in common or historical use, lowest first. */
export const REFERENCE_PITCHES: readonly ReferencePitch[] = [
  { name: 'Baroque', a4: 415 },
  { name: 'Classical', a4: 430 },
  { name: 'Scientific (C4 = 256 Hz)', a4: 430.54 },
  { name: 'Verdi', a4: 432 },
  { name: 'Concert (ISO 16)', a4: 440 },
  { name: 'Orchestral', a4: 442 },
  { name: 'Orchestral, bright', a4: 444 },
]

/** Lowest and highest A4 accepted as a reference, in Hz: about a fourth either side of 440. */
export const MIN_A4 = 330
export const MAX_A4 = 587

export interface Tuning {
  /** Frequency of A4 in Hz. A4 keeps this pitch in every temperament and key. */
  readonly a4: number
  readonly temperament: Temperament
  /**
   * Chroma (0 is C) the temperament's ratios are measured from. It makes no
   * difference in equal temperament; in the others it is the key that sounds
   * purest, so set it to the tonic of the music.
   */
  readonly tonic: number
}

/** Concert pitch in equal temperament. */
export const STANDARD_TUNING: Tuning = { a4: 440, temperament: EQUAL_TEMPERAMENT, tonic: 0 }

/** Ratio of the pitch `semitones` above the tonic, in any octave. */
function ratio(temperament: Temperament, semitones: number): number {
  return temperament[mod(semitones, OCTAVE)] * 2 ** Math.floor(semitones / OCTAVE)
}

/** Frequency in Hz of a MIDI note number. */
export function midiToFrequency(midi: number, tuning: Tuning = STANDARD_TUNING): number {
  // Both pitches are measured from the tonic, then scaled so A4 lands on the
  // reference. (The tonic chroma doubles as the MIDI number of a low tonic.)
  const { a4, temperament, tonic } = tuning
  return (a4 * ratio(temperament, midi - tonic)) / ratio(temperament, A4_MIDI - tonic)
}

/** Frequency in Hz of a note. A note without an octave is taken in octave 4. */
export function noteToFrequency(note: Note, tuning: Tuning = STANDARD_TUNING): number {
  return midiToFrequency(toMidi(note), tuning)
}

/** Raises a frequency by a number of cents (lowers it when negative). */
export function detune(frequency: number, cents: number): number {
  return frequency * 2 ** (cents / CENTS_PER_OCTAVE)
}

/** Distance in cents from one frequency up to another. */
export function centsBetween(from: number, to: number): number {
  return CENTS_PER_OCTAVE * Math.log2(to / from)
}

/**
 * The equal tempered note closest to a frequency, and how far off it is:
 * positive `cents` means the frequency is sharp of the note. This is what a
 * tuner displays. Pass the result's `midi` to `midiToNote` for a name.
 */
export function nearestMidi(frequency: number, a4 = STANDARD_TUNING.a4): { midi: number; cents: number } {
  const exact = A4_MIDI + centsBetween(a4, frequency) / 100 // fractional MIDI number
  const midi = Math.round(exact)
  return { midi, cents: (exact - midi) * 100 }
}

/**
 * The note closest to a frequency in a tuning (any temperament), and how far
 * off it is in cents: positive means sharp. Unlike `nearestMidi`, which
 * assumes equal temperament, this measures against the tuning's own pitches,
 * so a tuner set to just intonation shows a pure third as in tune.
 */
export function nearestNote(frequency: number, tuning: Tuning = STANDARD_TUNING): { midi: number; cents: number } {
  // Start from the equal tempered guess, then check its neighbours, since a
  // temperament moves notes by well under a semitone.
  const guess = nearestMidi(frequency, tuning.a4).midi
  let best = { midi: guess, cents: centsBetween(midiToFrequency(guess, tuning), frequency) }
  for (const midi of [guess - 1, guess + 1]) {
    const cents = centsBetween(midiToFrequency(midi, tuning), frequency)
    if (Math.abs(cents) < Math.abs(best.cents)) best = { midi, cents }
  }
  return best
}

/** Speed of sound in air at about 20 °C, in metres per second. */
export const SPEED_OF_SOUND = 343

/** Wavelength in metres of a frequency in air. */
export function wavelength(frequency: number): number {
  return SPEED_OF_SOUND / frequency
}
