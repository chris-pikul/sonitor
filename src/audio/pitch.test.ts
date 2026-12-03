import { describe, expect, it } from 'vitest'
import { detectPitch, level } from './pitch.ts'

const RATE = 44_100
const SIZE = 4096

/** A block of a wave made of the given harmonics (amplitude per harmonic, starting at the fundamental). */
function wave(frequency: number, harmonics: readonly number[] = [1]): Float32Array {
  return Float32Array.from({ length: SIZE }, (_, index) =>
    harmonics.reduce((sum, amplitude, harmonic) => sum + amplitude * Math.sin((2 * Math.PI * frequency * (harmonic + 1) * index) / RATE), 0) * 0.5,
  )
}

describe('pitch detection', () => {
  it('finds a sine within a cent', () => {
    for (const frequency of [82.41, 110, 196, 440, 987.77]) {
      const found = detectPitch(wave(frequency), RATE)!
      expect(Math.abs(1200 * Math.log2(found.frequency / frequency))).toBeLessThan(1)
      expect(found.clarity).toBeGreaterThan(0.9)
    }
  })

  it('finds the fundamental of a rich tone, not an overtone', () => {
    // A string-like tone whose second harmonic is louder than its fundamental.
    const found = detectPitch(wave(110, [0.6, 1, 0.5, 0.3, 0.2]), RATE)!
    expect(Math.round(found.frequency)).toBe(110)
  })

  it('ignores silence and noise', () => {
    expect(detectPitch(new Float32Array(SIZE), RATE)).toBeUndefined()
    let seed = 1
    const noise = Float32Array.from({ length: SIZE }, () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647 - 0.5
    })
    expect(detectPitch(noise, RATE)).toBeUndefined()
    expect(level(Float32Array.from([1, -1, 1, -1]))).toBe(1)
  })
})
