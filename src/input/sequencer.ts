/**
 * The sequencer: plays a list of chords in time, one after another, through
 * the player like any other input. Each chord sounds in the current
 * instrument and tuning, lights up on the instruments, and is marked as the
 * session's chord while it plays.
 *
 * The steps and their length are read afresh at every step, so editing the
 * progression or the tempo while it plays takes effect on the next chord.
 */

import { createStore } from '../lib/store.ts'
import { session } from '../state/session.ts'
import type { Chord } from '../theory/index.ts'
import { stopAudition } from './audition.ts'
import { noteOn, releaseSource } from './player.ts'

/** Source name for sequenced notes (see player.ts). */
const SOURCE = 'sequence'

/** One chord to play: its notes as MIDI numbers, and the chord they are, for marking. */
export interface SequenceStep {
  readonly midis: readonly number[]
  readonly chord: Chord
}

export interface Sequence {
  /** The steps to play, read at every step. */
  readonly steps: () => readonly SequenceStep[]
  /** How long each step lasts, in milliseconds, read at every step. */
  readonly stepMs: () => number
  /** Whether to start over after the last step, read at the end. */
  readonly loop: () => boolean
}

/** Whether a sequence is playing, and which step is sounding, for the UI. */
export const sequenceState = createStore<{ playing: boolean; step: number | undefined }>({
  playing: false,
  step: undefined,
})

let timer: ReturnType<typeof setTimeout> | undefined
let current: Sequence | undefined

function play(index: number): void {
  if (!current) return
  const steps = current.steps()
  let at = index
  if (at >= steps.length) {
    if (!current.loop() || steps.length === 0) return stopSequence()
    at = 0
  }
  const step = steps[at]
  releaseSource(SOURCE)
  for (const midi of step.midis) noteOn(midi, SOURCE, undefined, false)
  session.set({ chord: step.chord })
  sequenceState.set({ playing: true, step: at })
  timer = setTimeout(() => play(at + 1), current.stepMs())
}

/** Starts playing from `from` (the first step by default), stopping anything already playing. */
export function playSequence(sequence: Sequence, from = 0): void {
  stopSequence()
  // A chord still ringing from a click would blur into the first steps.
  stopAudition()
  current = sequence
  play(from)
}

/** Stops playback, silences it, and clears the chord it was marking. */
export function stopSequence(): void {
  clearTimeout(timer)
  timer = undefined
  const wasPlaying = current !== undefined
  current = undefined
  releaseSource(SOURCE)
  if (wasPlaying) session.set({ chord: undefined })
  sequenceState.set({ playing: false, step: undefined })
}
