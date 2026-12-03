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

/* ---------------------------------------------------------------------------
 * Clock and clicks, for the metronome (input/metronome.ts)
 * ------------------------------------------------------------------------ */

/** The audio clock, in seconds, starting the context if needed. Clicks are scheduled against it. */
export function audioNow(): number {
  return ensureContext().context.currentTime
}

/** How loud and high each kind of click is: the bar's first beat, other beats, and subdivisions. */
const CLICKS = {
  accent: { frequency: 1760, gain: 0.9 },
  beat: { frequency: 1320, gain: 0.6 },
  sub: { frequency: 990, gain: 0.3 },
} as const

export type ClickKind = keyof typeof CLICKS

/** Seconds a click lasts: a short blip with a fast decay, like a woodblock. */
const CLICK_LENGTH = 0.05

/** Schedules a click at a time on the audio clock, through the master volume. */
export function scheduleClick(when: number, kind: ClickKind): void {
  const audio = ensureContext()
  const { frequency, gain } = CLICKS[kind]
  const oscillator = audio.context.createOscillator()
  const envelope = audio.context.createGain()
  oscillator.type = 'triangle'
  oscillator.frequency.value = frequency
  envelope.gain.setValueAtTime(gain, when)
  envelope.gain.exponentialRampToValueAtTime(0.001, when + CLICK_LENGTH)
  oscillator.connect(envelope).connect(audio.master)
  oscillator.start(when)
  oscillator.stop(when + CLICK_LENGTH)
}

/* ---------------------------------------------------------------------------
 * Microphone, for the tuner
 * ------------------------------------------------------------------------ */

let microphone: { stream: MediaStream; source: MediaStreamAudioSourceNode; analyser: AnalyserNode } | undefined

/** Samples the tuner analyses at a time: enough for two periods of a low B on a bass. */
const ANALYSER_SIZE = 4096

/**
 * Opens the microphone and returns an analyser to read its samples from, and
 * the sample rate. The browser asks the user for permission the first time.
 * Processing that would colour the pitch (echo cancelling, noise
 * suppression, automatic gain) is turned off. The microphone is never played
 * out loud.
 */
export async function openMicrophone(): Promise<{ analyser: AnalyserNode; sampleRate: number }> {
  const audio = ensureContext()
  if (!microphone) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
    const source = audio.context.createMediaStreamSource(stream)
    const analyser = audio.context.createAnalyser()
    analyser.fftSize = ANALYSER_SIZE
    source.connect(analyser)
    microphone = { stream, source, analyser }
  }
  return { analyser: microphone.analyser, sampleRate: audio.context.sampleRate }
}

/** Closes the microphone, so the browser's recording indicator goes off. */
export function closeMicrophone(): void {
  if (!microphone) return
  microphone.source.disconnect()
  for (const track of microphone.stream.getTracks()) track.stop()
  microphone = undefined
}
