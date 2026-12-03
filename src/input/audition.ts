/**
 * Auditioning: the app playing notes by itself so the user can hear them,
 * such as a chord clicked in a list. The notes go through the player like any
 * other input, so they sound in the current instrument and tuning and light
 * up on the instruments while they ring.
 */

import { OCTAVE, chordNotes, toMidi } from '../theory/index.ts'
import type { Chord, Note } from '../theory/index.ts'
import { noteOff, noteOn, releaseSource } from './player.ts'

/** Source name for auditioned notes (see player.ts). */
const SOURCE = 'audition'

/** How long an auditioned sound is held before it is released, in milliseconds. */
const HOLD_MS = 1200

/** Octave the root of an auditioned chord is placed in: C3 to B3, a comfortable middle register. */
const CHORD_OCTAVE = 3

/** Octave a lone note is placed in when it has none of its own. */
const NOTE_OCTAVE = 4

let timer: ReturnType<typeof setTimeout> | undefined
/** Timers of a sequence in progress (see `auditionSequence`). */
const steps = new Set<ReturnType<typeof setTimeout>>()

/** Silences any audition still sounding. */
export function stopAudition(): void {
  clearTimeout(timer)
  for (const step of steps) clearTimeout(step)
  steps.clear()
  releaseSource(SOURCE)
}

/** Plays MIDI notes together for a moment, cutting off anything still sounding from an earlier audition. */
export function audition(midis: readonly number[]): void {
  stopAudition()
  for (const midi of midis) noteOn(midi, SOURCE, undefined, false)
  timer = setTimeout(() => releaseSource(SOURCE), HOLD_MS)
}

/**
 * Plays MIDI notes one after another, `stepMs` apart. As a `strum` every note
 * keeps ringing until the end (a guitar chord, low string first); otherwise
 * each note stops as the next starts (a scale played as a melody).
 */
export function auditionSequence(midis: readonly number[], stepMs: number, strum = false): void {
  stopAudition()
  midis.forEach((midi, index) => {
    const step = setTimeout(() => {
      steps.delete(step)
      if (!strum && index > 0) noteOff(midis[index - 1], SOURCE)
      noteOn(midi, SOURCE, undefined, false)
    }, index * stepMs)
    steps.add(step)
  })
  timer = setTimeout(() => releaseSource(SOURCE), midis.length * stepMs + (strum ? HOLD_MS : stepMs))
}

/**
 * The MIDI notes of a chord in a close voicing: root in octave 3 and the other
 * tones stacked above it. A slash chord's bass goes below the root, in the
 * octave under it.
 */
export function chordVoicing(chord: Chord): number[] {
  const root = { ...chord.root, octave: CHORD_OCTAVE }
  const tones = chordNotes({ root, type: chord.type }).map(toMidi)
  if (!chord.bass) return tones
  const bass = toMidi({ ...chord.bass, octave: CHORD_OCTAVE - 1 })
  // Keep the bass below the root, and drop the tone it doubles.
  const below = bass >= tones[0] ? bass - OCTAVE : bass
  return [below, ...tones.filter((midi) => midi % OCTAVE !== below % OCTAVE)]
}

/** Plays a chord in a close voicing. */
export function auditionChord(chord: Chord): void {
  audition(chordVoicing(chord))
}

/** Plays a single note, in octave 4 unless it has an octave of its own. */
export function auditionNote(note: Note): void {
  audition([toMidi({ ...note, octave: note.octave ?? NOTE_OCTAVE })])
}
