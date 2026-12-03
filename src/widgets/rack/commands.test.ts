import { describe, expect, it } from 'vitest'
import { formatChord, formatScale } from '../../theory/index.ts'
import { matchesQuery, parseIntents } from './commands.ts'
import type { Intent } from './commands.ts'

/** Each intent as short text, so expectations read like what the palette offers. */
function summarize(intent: Intent): string {
  switch (intent.kind) {
    case 'tempo':
      return `tempo ${intent.bpm}`
    case 'a4':
      return `a4 ${intent.hz}`
    case 'scale':
      return `scale ${formatScale(intent.scale)}`
    case 'chord':
      return `chord ${formatChord(intent.chord)}`
  }
}
const intents = (text: string) => parseIntents(text).map(summarize).join(', ')

describe('command palette', () => {
  it('reads tempos and reference pitches', () => {
    expect(intents('128')).toBe('tempo 128')
    expect(intents('92.5 bpm')).toBe('tempo 92.5')
    expect(intents('tempo 140')).toBe('tempo 140')
    expect(intents('432 hz')).toBe('a4 432')
    expect(intents('A4 415')).toBe('a4 415')
    expect(intents('5000')).toBe('')
  })

  it('reads scales and chords', () => {
    expect(intents('E dorian')).toBe('scale E dorian')
    expect(intents('Dm7b5')).toBe('chord Dm7b5')
    expect(intents('Bb')).toBe('scale Bb major, chord Bb')
    expect(intents('open timing')).toBe('')
    expect(intents('')).toBe('')
  })

  it('matches commands by word starts', () => {
    expect(matchesQuery('op tim', 'Open Timing')).toBe(true)
    expect(matchesQuery('timing', 'Open Timing')).toBe(true)
    expect(matchesQuery('delay', 'Open Timing', ['delay', 'reverb'])).toBe(true)
    expect(matchesQuery('iming', 'Open Timing')).toBe(false)
    expect(matchesQuery('', 'Anything')).toBe(true)
  })
})
