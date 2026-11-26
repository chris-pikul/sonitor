/**
 * The audio engine: one AudioContext, one master volume, and a voice per
 * sounding note. It knows nothing about who is playing (see input/player.ts)
 * and follows the instrument and volume in the settings store.
 */

import { createStore } from '../lib/store.ts'
import { settings } from '../state/settings.ts'
import { findInstrument } from './instruments.ts'
import type { Instrument, Voice } from './instruments.ts'

/** Whether the selected instrument can be played yet. */
export type AudioStatus = 'loading' | 'ready' | 'error'

/** Loading state of the selected instrument, for the UI. */
export const audioState = createStore<{ status: AudioStatus }>({ status: 'loading' })

let context: AudioContext | undefined
let master: GainNode | undefined
let instrument: Instrument = findInstrument(settings.get().instrument)

/** Voices by MIDI number. A note can only sound once at a time. */
const voices = new Map<number, Voice>()

/** Seconds a voice is given to fade when the same note is struck again. */
const RETRIGGER_FADE = 0.03

/** Seconds over which a volume change is smoothed, so dragging the slider does not crackle. */
const VOLUME_SMOOTHING = 0.02

/** Gain for a volume setting. Squared so the slider feels even to the ear. */
function volumeGain(volume: number): number {
  return volume * volume
}

/**
 * Returns the audio context, creating it on first use and waking it if the
 * browser has suspended it. Browsers only allow audio to start from a user
 * gesture, so this is first called from a key press, not at page load.
 */
function ensureContext(): { context: AudioContext; master: GainNode } {
  if (!context || !master) {
    context = new AudioContext({ latencyHint: 'interactive' })
    master = context.createGain()
    master.gain.value = volumeGain(settings.get().volume)
    // A compressor after the master gain keeps big chords from clipping.
    master.connect(context.createDynamicsCompressor()).connect(context.destination)
  }
  if (context.state === 'suspended') void context.resume()
  return { context, master }
}

/** Starts a note. `frequency` is in Hz and `velocity` runs from 0 to 1. */
export function startNote(midi: number, frequency: number, velocity: number): void {
  const audio = ensureContext()
  // Striking a note that is still ringing replaces it.
  voices.get(midi)?.stop(audio.context.currentTime + RETRIGGER_FADE)
  const voice = instrument.start(audio.context, audio.master, frequency, velocity)
  if (voice) voices.set(midi, voice)
  else voices.delete(midi)
}

/** Releases a note. Does nothing if it is not sounding. */
export function stopNote(midi: number): void {
  const voice = voices.get(midi)
  if (!voice || !context) return
  voice.stop(context.currentTime)
  voices.delete(midi)
}

/** Releases every note. */
export function stopAllNotes(): void {
  for (const midi of [...voices.keys()]) stopNote(midi)
}

/** Switches to the instrument with the given id and loads it. */
function selectInstrument(id: string): void {
  const selected = findInstrument(id)
  instrument = selected
  audioState.set({ status: 'loading' })
  selected.load().then(
    // Ignore the result if the user has moved on to another instrument.
    () => instrument === selected && audioState.set({ status: 'ready' }),
    () => instrument === selected && audioState.set({ status: 'error' }),
  )
}

/**
 * Loads the selected instrument and keeps the engine in step with the
 * settings from then on. Call once at startup.
 */
export function startAudio(): void {
  let { instrument: instrumentId, volume } = settings.get()
  selectInstrument(instrumentId)

  // Wake the audio context on the first click or key press anywhere. Without
  // this, notes from a MIDI controller (which are not user gestures) would be
  // silent until the user happened to play a note on screen.
  const unlock = () => void ensureContext()
  window.addEventListener('pointerdown', unlock, { once: true })
  window.addEventListener('keydown', unlock, { once: true })

  settings.subscribe(() => {
    const next = settings.get()
    if (next.instrument !== instrumentId) {
      instrumentId = next.instrument
      stopAllNotes()
      selectInstrument(instrumentId)
    }
    if (next.volume !== volume) {
      volume = next.volume
      if (context && master) master.gain.setTargetAtTime(volumeGain(volume), context.currentTime, VOLUME_SMOOTHING)
    }
  })
}
