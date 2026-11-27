/**
 * The player: the single place where "a note went down" and "a note came up"
 * are handled, whatever produced them. Every input (pointer, computer
 * keyboard, MIDI) calls `noteOn` and `noteOff` here, and the player does two
 * things with them: makes sound through the audio engine, and publishes the
 * held notes to the session so other widgets can react. In selecting mode it
 * also toggles the note in the session's selection.
 */

import { startNote, stopAllNotes, stopNote } from '../audio/engine.ts'
import { session, toggleSelection } from '../state/session.ts'
import { settings } from '../state/settings.ts'
import { OCTAVE, midiToFrequency } from '../theory/index.ts'

/** MIDI note numbers run from 0 to 127. */
const MIDI_NOTES = 128

/**
 * Which inputs are holding each note. A note keeps sounding until every
 * input that pressed it has let go, so releasing a key on screen does not cut
 * off the same note held on a controller. A source is any string that
 * identifies one input, such as `"midi"` or `"pointer:3"`.
 */
const holders = new Map<number, Set<string>>()

/** Whether the sustain pedal is down. */
let pedal = false

/** Notes that were let go while the pedal was down and are still ringing. */
const sustained = new Set<number>()

/** The held notes, lowest first, as published to the session. */
function heldNotes(): number[] {
  return [...holders.keys()].sort((a, b) => a - b)
}

/** Publishes the held notes. */
function publish(): void {
  session.set({ held: heldNotes() })
}

/**
 * Presses a note for `source`. `velocity` runs from 0 to 1; inputs that
 * cannot sense it leave it out and get the velocity from the settings.
 * `pick` is false for notes the app plays by itself (auditioning a chord),
 * which must not count as the user picking notes in selecting mode.
 */
export function noteOn(midi: number, source: string, velocity = settings.get().velocity, pick = true): void {
  if (!Number.isInteger(midi) || midi < 0 || midi >= MIDI_NOTES) return
  const sources = holders.get(midi) ?? new Set()
  sources.add(source)
  holders.set(midi, sources)
  sustained.delete(midi) // struck again, so it is held rather than ringing on

  startNote(midi, midiToFrequency(midi, session.get().tuning), velocity)
  // One update for both fields, so listeners see them change together.
  session.set({ held: heldNotes(), lastNote: midi })
  // In selecting mode a press also picks (or unpicks) the note. Doing it here
  // means the pointer, the computer keyboard, and MIDI all work the same way.
  if (pick && session.get().selecting) toggleSelection(midi % OCTAVE)
}

/** Lets go of a note for `source`. The sound stops once no input holds it. */
export function noteOff(midi: number, source: string): void {
  const sources = holders.get(midi)
  if (!sources?.delete(source)) return
  if (sources.size > 0) return // another input still has it down

  holders.delete(midi)
  if (pedal) sustained.add(midi)
  else stopNote(midi)
  publish()
}

/** Moves the sustain pedal. Lifting it stops the notes it was holding. */
export function setSustain(down: boolean): void {
  pedal = down
  if (down) return
  for (const midi of sustained) stopNote(midi)
  sustained.clear()
}

/**
 * Lets go of every note held by sources starting with `prefix`. Used when an
 * input goes away without sending its releases: the window loses focus, a
 * MIDI device is unplugged, a mode is switched off.
 */
export function releaseSource(prefix: string): void {
  for (const [midi, sources] of [...holders]) {
    for (const source of [...sources]) {
      if (source.startsWith(prefix)) noteOff(midi, source)
    }
  }
}

/** Silences everything at once. The fix for a stuck note. */
export function panic(): void {
  holders.clear()
  sustained.clear()
  pedal = false
  stopAllNotes()
  publish()
}
