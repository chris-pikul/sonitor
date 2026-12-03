/**
 * Pitch detection for the tuner: finds the fundamental frequency of a short
 * block of audio samples. Pure, so it can be tested with made-up waves.
 *
 * It uses the YIN method. For each candidate period it measures how much the
 * signal differs from itself shifted by that period, normalises that so short
 * periods are not favoured, and takes the first period whose difference
 * drops below a threshold (the first, not the smallest, so a note is not
 * mistaken for the octave below it). A parabola through the neighbouring
 * values then refines the period to a fraction of a sample.
 */

export interface PitchOptions {
  /** Lowest and highest frequencies looked for, in Hz. */
  readonly minHz?: number
  readonly maxHz?: number
  /** How alike a period must be to count, 0 (identical) to 1; YIN's usual 0.1 to 0.15. */
  readonly threshold?: number
  /** Blocks quieter than this (root mean square) are treated as silence. */
  readonly minLevel?: number
}

export interface Pitch {
  readonly frequency: number
  /** How periodic the block is, 0 to 1: near 1 for a clean note. */
  readonly clarity: number
}

/** Root mean square level of a block of samples. */
export function level(samples: ArrayLike<number>): number {
  let sum = 0
  for (let index = 0; index < samples.length; index++) sum += samples[index] * samples[index]
  return Math.sqrt(sum / samples.length)
}

export function detectPitch(samples: Float32Array, sampleRate: number, options: PitchOptions = {}): Pitch | undefined {
  const { minHz = 40, maxHz = 1500, threshold = 0.12, minLevel = 0.01 } = options
  if (level(samples) < minLevel) return undefined

  const minPeriod = Math.max(2, Math.floor(sampleRate / maxHz))
  const maxPeriod = Math.min(Math.floor(sampleRate / minHz), Math.floor(samples.length / 2))
  if (maxPeriod <= minPeriod) return undefined
  const window = samples.length - maxPeriod

  // Difference for each period, then the cumulative mean normalised form.
  const normalised = new Float32Array(maxPeriod + 1)
  normalised[0] = 1
  let running = 0
  for (let period = 1; period <= maxPeriod; period++) {
    let difference = 0
    for (let index = 0; index < window; index++) {
      const delta = samples[index] - samples[index + period]
      difference += delta * delta
    }
    running += difference
    normalised[period] = running === 0 ? 1 : (difference * period) / running
  }

  // The first dip under the threshold, followed down to its lowest point.
  let best = -1
  for (let period = minPeriod; period <= maxPeriod; period++) {
    if (normalised[period] < threshold) {
      while (period + 1 <= maxPeriod && normalised[period + 1] < normalised[period]) period++
      best = period
      break
    }
  }
  if (best < 0) return undefined

  // Parabolic interpolation between the neighbours for a fractional period.
  const before = normalised[best - 1] ?? normalised[best]
  const after = normalised[best + 1] ?? normalised[best]
  const curve = before + after - 2 * normalised[best]
  const shift = curve === 0 ? 0 : (before - after) / (2 * curve)
  return { frequency: sampleRate / (best + shift), clarity: Math.max(0, 1 - normalised[best]) }
}
