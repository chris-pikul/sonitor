/**
 * Tempo and timing: turning beats per minute into milliseconds and back, for
 * setting delays, reverbs, LFOs and anything else that should move in time
 * with a song.
 *
 * Tempo counts quarter notes, as every DAW and delay pedal does, so a beat
 * here is always a quarter note and note lengths are measured in quarters (a
 * half note is 2, an eighth 0.5). A bar holds as many quarters as its time
 * signature says: 4 in 4/4, 3 in 6/8.
 */

/** Tempo limits, in beats per minute. */
export const MIN_BPM = 20
export const MAX_BPM = 300

/** Milliseconds in a minute, the unit BPM is counted in. */
const MINUTE_MS = 60_000

/* ---------------------------------------------------------------------------
 * Note values
 *
 * A note value is a fraction of a whole note, optionally dotted (half again
 * as long) or a triplet (three in the time of two).
 * ------------------------------------------------------------------------ */

export type Feel = 'straight' | 'dotted' | 'triplet'

export const FEELS: readonly Feel[] = ['straight', 'dotted', 'triplet']

/** How much each feel stretches a straight note. */
const FEEL_FACTOR: Record<Feel, number> = { straight: 1, dotted: 1.5, triplet: 2 / 3 }

export interface NoteValue {
  /** The fraction of a whole note: "1/4". */
  readonly name: string
  /** Length in quarter notes (beats). */
  readonly beats: number
}

/** Whole note down to 128th, longest first. */
export const NOTE_VALUES: readonly NoteValue[] = [1, 2, 4, 8, 16, 32, 64, 128].map((division) => ({
  name: `1/${division}`,
  beats: 4 / division,
}))

/** Length in beats of a note value played with a feel. */
export function noteBeats(value: NoteValue, feel: Feel = 'straight'): number {
  return value.beats * FEEL_FACTOR[feel]
}

/** A note value with its feel, as text: "1/8", "1/8 dotted", "1/4 triplet". */
export function formatNoteValue(value: NoteValue, feel: Feel = 'straight'): string {
  return feel === 'straight' ? value.name : `${value.name} ${feel}`
}

/* ---------------------------------------------------------------------------
 * Beats and milliseconds
 * ------------------------------------------------------------------------ */

/** Milliseconds per beat. */
export function beatMs(bpm: number): number {
  return MINUTE_MS / bpm
}

/** How long a number of beats lasts, in milliseconds. */
export function beatsToMs(beats: number, bpm: number): number {
  return beats * beatMs(bpm)
}

/** How many beats fit in a time. */
export function msToBeats(ms: number, bpm: number): number {
  return ms / beatMs(bpm)
}

/** The tempo at which a time lasts exactly a number of beats (one by default). */
export function bpmForMs(ms: number, beats = 1): number {
  return (MINUTE_MS * beats) / ms
}

/** A period as a rate, for LFOs and tremolo: 500 ms is 2 Hz. */
export function msToHz(ms: number): number {
  return 1000 / ms
}

/** How many samples a time spans at a sample rate. */
export function msToSamples(ms: number, sampleRate: number): number {
  return (ms * sampleRate) / 1000
}

/** The note value closest to a length, and how far the length is from it. */
export interface NearestNote {
  readonly value: NoteValue
  readonly feel: Feel
  /** The note value's own length, in beats. */
  readonly beats: number
  /** How much longer (positive) or shorter (negative) the length is, as a fraction: 0.02 is 2% longer. */
  readonly deviation: number
}

/**
 * Finds the note value (any division and feel) nearest a length in beats.
 * Lengths are compared by ratio, not difference, so a 1/64 that is off by a
 * few milliseconds counts as far as a whole note off by a hundred.
 */
export function nearestNoteValue(beats: number): NearestNote {
  let best: NearestNote | undefined
  for (const value of NOTE_VALUES) {
    for (const feel of FEELS) {
      const candidate = noteBeats(value, feel)
      if (!best || Math.abs(Math.log(beats / candidate)) < Math.abs(Math.log(beats / best.beats))) {
        best = { value, feel, beats: candidate, deviation: beats / candidate - 1 }
      }
    }
  }
  return best!
}

/* ---------------------------------------------------------------------------
 * Tap tempo
 * ------------------------------------------------------------------------ */

/**
 * The tempo of a run of taps (times in milliseconds, in order): the average
 * gap between them. Needs at least two taps.
 */
export function bpmFromTaps(times: readonly number[]): number | undefined {
  if (times.length < 2) return undefined
  const gap = (times[times.length - 1] - times[0]) / (times.length - 1)
  return gap > 0 ? bpmForMs(gap) : undefined
}

/* ---------------------------------------------------------------------------
 * Bars and time signatures
 * ------------------------------------------------------------------------ */

export interface Meter {
  /** Beats in a bar: the top number. */
  readonly count: number
  /** The note that gets the beat: the bottom number (4 for quarters, 8 for eighths). */
  readonly unit: number
}

/** Common time signatures, for menus. */
export const METERS: readonly Meter[] = [
  { count: 4, unit: 4 },
  { count: 3, unit: 4 },
  { count: 2, unit: 4 },
  { count: 5, unit: 4 },
  { count: 6, unit: 8 },
  { count: 7, unit: 8 },
  { count: 9, unit: 8 },
  { count: 12, unit: 8 },
]

export function formatMeter(meter: Meter): string {
  return `${meter.count}/${meter.unit}`
}

/** Reads "6/8". The bottom number must be a power of two from 1 to 64. */
export function parseMeter(text: string): Meter | undefined {
  const match = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(text)
  if (!match) return undefined
  const count = Number(match[1])
  const unit = Number(match[2])
  if (count < 1 || ![1, 2, 4, 8, 16, 32, 64].includes(unit)) return undefined
  return { count, unit }
}

/** Length of one bar, in quarter-note beats. */
export function barBeats(meter: Meter): number {
  return (meter.count * 4) / meter.unit
}

/** The tempo at which a number of bars lasts a given time. */
export function bpmForBars(bars: number, meter: Meter, ms: number): number {
  return bpmForMs(ms, bars * barBeats(meter))
}

/**
 * A time as minutes, seconds and milliseconds: "3:07.500". Hours are added
 * when needed: "1:02:03.000".
 */
export function formatClock(ms: number): string {
  const total = Math.round(ms)
  const millis = total % 1000
  const seconds = Math.floor(total / 1000) % 60
  const minutes = Math.floor(total / 60_000) % 60
  const hours = Math.floor(total / 3_600_000)
  const tail = `${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${tail}` : `${minutes}:${tail}`
}

/* ---------------------------------------------------------------------------
 * Changing tempo
 *
 * Speeding a recording up by playing it faster (varispeed, or a turntable's
 * pitch fader) raises its pitch with it: twice the speed is an octave up, so
 * each semitone multiplies the tempo by the twelfth root of two.
 * ------------------------------------------------------------------------ */

/** The tempo a recording plays at when sped up (or down, if negative) by a number of semitones. */
export function shiftBpm(bpm: number, semitones: number): number {
  return bpm * 2 ** (semitones / 12)
}

/** How many semitones a recording moves when played at another tempo. */
export function semitonesBetween(fromBpm: number, toBpm: number): number {
  return 12 * Math.log2(toBpm / fromBpm)
}

/* ---------------------------------------------------------------------------
 * Reverb
 *
 * A reverb sits in time when its tail dies away by the next note of a chosen
 * length: a short pre-delay (a small note value, often 1/64) to keep the dry
 * attack clear, then a decay filling the rest of the note.
 * ------------------------------------------------------------------------ */

export interface ReverbTiming {
  readonly preDelayMs: number
  readonly decayMs: number
  /** Pre-delay plus decay: the length of the note it fills. */
  readonly totalMs: number
}

/** Pre-delay and decay that together last `beats`, with the pre-delay lasting `preDelayBeats`. */
export function reverbTiming(bpm: number, beats: number, preDelayBeats: number): ReverbTiming {
  const totalMs = beatsToMs(beats, bpm)
  const preDelayMs = beatsToMs(preDelayBeats, bpm)
  return { preDelayMs, decayMs: totalMs - preDelayMs, totalMs }
}

/* ---------------------------------------------------------------------------
 * Text
 * ------------------------------------------------------------------------ */

/** Rounds to a number of decimal places and drops trailing zeros: 31.25 → "31.3", 375 → "375". */
export function formatNumber(value: number, decimals = 1): string {
  const scale = 10 ** decimals
  return String(Math.round(value * scale) / scale)
}
