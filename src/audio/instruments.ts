/**
 * Instruments: the sound banks the keyboard can play.
 *
 * Two kinds share one interface. Sampled instruments play recordings from
 * `public/soundfonts/` and are what "soundfont" means in the UI. Synth
 * instruments are plain oscillators: they need no files, sustain for as long
 * as a key is held, and stay exactly in tune in any temperament.
 *
 * To add a sampled instrument, put its samples in a new folder (same file
 * names as the others) and add a `sampled(...)` line to `INSTRUMENTS`.
 */

import { formatNote, midiToFrequency, midiToNote } from '../theory/index.ts'

/** One sounding note. */
export interface Voice {
  /** Starts the note's release at `time` (in the audio context's clock). */
  stop(time: number): void
}

export interface Instrument {
  readonly id: string
  readonly name: string
  /** Fetches whatever the instrument needs. Safe to call more than once. */
  load(): Promise<void>
  /**
   * Starts a note now. `frequency` is the exact pitch wanted in Hz, which
   * already includes the tuning; `velocity` runs from 0 to 1. Returns
   * `undefined` if the instrument has not finished loading.
   */
  start(context: AudioContext, output: AudioNode, frequency: number, velocity: number): Voice | undefined
}

/** Loudness for a velocity. Squaring makes soft notes properly soft. */
function velocityGain(velocity: number): number {
  return velocity * velocity
}

/**
 * Fades a gain to silence starting at `time`. `setTargetAtTime` decays
 * exponentially and takes a time constant; after three of them the level is
 * down about 95%, so a third of the release time is used.
 */
function release(gain: AudioParam, time: number, seconds: number): void {
  gain.cancelScheduledValues(time)
  gain.setTargetAtTime(0, time, seconds / 3)
}

// ---------------------------------------------------------------------------
// Sampled instruments
// ---------------------------------------------------------------------------

/** Lowest and highest sampled notes (A0 and C8, the piano's range). */
const FIRST_SAMPLE = 21
const LAST_SAMPLE = 108

/** Semitones between one sample and the next. */
const SAMPLE_SPACING = 3

/** MIDI numbers that have a sample file. */
export const SAMPLE_NOTES: readonly number[] = Array.from(
  { length: (LAST_SAMPLE - FIRST_SAMPLE) / SAMPLE_SPACING + 1 },
  (_, index) => FIRST_SAMPLE + index * SAMPLE_SPACING,
)

/** The sampled note closest to `midi`, which is never more than a few semitones away inside the range. */
export function nearestSample(midi: number): number {
  const snapped = FIRST_SAMPLE + Math.round((midi - FIRST_SAMPLE) / SAMPLE_SPACING) * SAMPLE_SPACING
  return Math.min(LAST_SAMPLE, Math.max(FIRST_SAMPLE, snapped))
}

/** File name of a sample: flats, with the octave, as in `Eb4.mp3`. */
export function sampleFile(midi: number): string {
  return `${formatNote(midiToNote(midi, 'flat'))}.mp3`
}

/** A decoded recording and where its sound actually begins. */
interface Sample {
  readonly buffer: AudioBuffer
  /** Seconds of silence at the start of the file, skipped on playback so notes speak at once. */
  readonly offset: number
}

/** Level below which the start of a file counts as silence. */
const SILENCE = 0.002

function leadingSilence(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0)
  let index = 0
  while (index < data.length && Math.abs(data[index]) < SILENCE) index++
  return index / buffer.sampleRate
}

/*
 * Samples are decoded with an offline context so that loading can start as
 * soon as the page opens. A real AudioContext is not allowed to run before the
 * user interacts with the page, but the buffers decoded here play in any
 * context.
 */
let decoder: OfflineAudioContext | undefined

async function loadSample(url: string): Promise<Sample> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`)
  decoder ??= new OfflineAudioContext(2, 1, 44100)
  const buffer = await decoder.decodeAudioData(await response.arrayBuffer())
  return { buffer, offset: leadingSilence(buffer) }
}

/**
 * An instrument played from the recordings in `public/soundfonts/<id>/`.
 * `releaseSeconds` is how long a note rings on after its key is let go.
 */
function sampled(id: string, name: string, releaseSeconds: number): Instrument {
  let samples: Map<number, Sample> | undefined
  let loading: Promise<void> | undefined

  return {
    id,
    name,
    load() {
      loading ??= Promise.all(
        SAMPLE_NOTES.map(async (midi) => {
          const url = `${import.meta.env.BASE_URL}soundfonts/${id}/${sampleFile(midi)}`
          return [midi, await loadSample(url)] as const
        }),
      ).then(
        (entries) => {
          samples = new Map(entries)
        },
        (error: unknown) => {
          loading = undefined // let a later call try again
          throw error
        },
      )
      return loading
    },
    start(context, output, frequency, velocity) {
      if (!samples) return undefined
      // Pick the recording nearest the wanted pitch, then change its speed to
      // land exactly on it. This is also what applies the tuning.
      const midi = nearestSample(Math.round(69 + 12 * Math.log2(frequency / 440)))
      const sample = samples.get(midi)
      if (!sample) return undefined

      const source = context.createBufferSource()
      source.buffer = sample.buffer
      source.playbackRate.value = frequency / midiToFrequency(midi) // samples are at concert pitch

      const envelope = context.createGain()
      envelope.gain.value = velocityGain(velocity)
      source.connect(envelope).connect(output)
      source.onended = () => envelope.disconnect()
      source.start(context.currentTime, sample.offset)

      return {
        stop(time) {
          release(envelope.gain, time, releaseSeconds)
          source.stop(time + releaseSeconds)
        },
      }
    },
  }
}

// ---------------------------------------------------------------------------
// Synth instruments
// ---------------------------------------------------------------------------

/** Seconds for a synth note to reach full level, short enough to feel instant without clicking. */
const SYNTH_ATTACK = 0.01

/** Seconds for a synth note to fade after its key is let go. */
const SYNTH_RELEASE = 0.2

/** A single oscillator with a soft attack and release. `level` evens out how loud the waveforms sound. */
function synth(id: string, name: string, wave: OscillatorType, level: number): Instrument {
  return {
    id,
    name,
    load: () => Promise.resolve(),
    start(context, output, frequency, velocity) {
      const now = context.currentTime
      const oscillator = context.createOscillator()
      oscillator.type = wave
      oscillator.frequency.value = frequency

      const envelope = context.createGain()
      envelope.gain.setValueAtTime(0, now)
      envelope.gain.linearRampToValueAtTime(level * velocityGain(velocity), now + SYNTH_ATTACK)
      oscillator.connect(envelope).connect(output)
      oscillator.onended = () => envelope.disconnect()
      oscillator.start(now)

      return {
        stop(time) {
          release(envelope.gain, time, SYNTH_RELEASE)
          oscillator.stop(time + SYNTH_RELEASE)
        },
      }
    },
  }
}

// ---------------------------------------------------------------------------
// The bank
// ---------------------------------------------------------------------------

/** Every instrument, in menu order. The first is the default. */
export const INSTRUMENTS: readonly Instrument[] = [
  sampled('piano', 'Grand Piano', 0.4),
  sampled('electric-piano', 'Electric Piano', 0.3),
  sampled('nylon-guitar', 'Nylon Guitar', 0.5),
  synth('sine', 'Sine', 'sine', 0.5),
  synth('triangle', 'Triangle', 'triangle', 0.5),
  synth('saw', 'Saw', 'sawtooth', 0.2),
]

/** The instrument with the given id, or the default when the id is unknown. */
export function findInstrument(id: string): Instrument {
  return INSTRUMENTS.find((instrument) => instrument.id === id) ?? INSTRUMENTS[0]
}
