/**
 * Tests for the input layer and the keyboard geometry: everything between a
 * physical key and a note, short of the browser APIs themselves.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

// The player drives the audio engine, which needs a browser. Replace it with
// spies so the tests can see exactly which notes would have sounded.
vi.mock('../audio/engine.ts', () => ({
  startNote: vi.fn(),
  stopNote: vi.fn(),
  stopAllNotes: vi.fn(),
}))

import { startNote, stopAllNotes, stopNote } from '../audio/engine.ts'
import { SAMPLE_NOTES, findInstrument, nearestSample, sampleFile } from '../audio/instruments.ts'
import { columnCount, placeInColumns } from '../lib/masonry.ts'
import { createStore } from '../lib/store.ts'
import { session } from '../state/session.ts'
import { ICONS } from '../components/icons.ts'
import { CHORD_TYPES, JUST_INTONATION, formatChord, formatNote, formatScale, toNote, toScale } from '../theory/index.ts'
import {
  harmonyScale,
  paletteChords,
  resolveChords,
  storedNumerals,
  voiceChords,
} from '../widgets/progression/model.ts'
import { searchChords } from '../widgets/chords/search.ts'
import { findKeys } from '../widgets/finder/search.ts'
import type { FinderScope } from '../widgets/finder/search.ts'
import {
  DOUBLE_MARKED_FRETS,
  MARKED_FRETS,
  fretboardHeight,
  layoutFretboard,
} from '../widgets/instrument/fretboardLayout.ts'
import { isBlackKey, keyboardRange, layoutKeys } from '../widgets/instrument/pianoLayout.ts'
import { codeToMidi, controlKey, midiToKeyLabel } from './computerKeyboard.ts'
import { parseMidiMessage } from './midi.ts'
import { noteOff, noteOn, panic, releaseSource, setSustain } from './player.ts'

describe('store', () => {
  it('merges updates and notifies only on real changes', () => {
    const store = createStore({ a: 1, b: 'x' })
    const listener = vi.fn()
    const unsubscribe = store.subscribe(listener)

    store.set({ a: 2 })
    expect(store.get()).toEqual({ a: 2, b: 'x' })
    expect(listener).toHaveBeenCalledTimes(1)

    store.set({ a: 2 }) // same value
    expect(listener).toHaveBeenCalledTimes(1)

    unsubscribe()
    store.set({ a: 3 })
    expect(listener).toHaveBeenCalledTimes(1)
  })
})

describe('player', () => {
  beforeEach(() => {
    panic()
    vi.clearAllMocks()
  })

  it('starts and stops notes and publishes what is held', () => {
    noteOn(64, 'a', 0.5)
    noteOn(60, 'a', 0.5)
    expect(session.get().held).toEqual([60, 64]) // lowest first
    expect(startNote).toHaveBeenCalledWith(60, expect.closeTo(261.626, 3), 0.5)

    noteOff(60, 'a')
    expect(stopNote).toHaveBeenCalledWith(60)
    expect(session.get().held).toEqual([64])
  })

  it('remembers the last note played after it is released', () => {
    noteOn(60, 'a')
    noteOn(67, 'a')
    expect(session.get().lastNote).toBe(67)
    noteOff(67, 'a')
    noteOff(60, 'a')
    expect(session.get().lastNote).toBe(67)
  })

  it('keeps a note sounding until every input lets go', () => {
    noteOn(60, 'pointer:1')
    noteOn(60, 'midi')
    noteOff(60, 'pointer:1')
    expect(stopNote).not.toHaveBeenCalled()
    expect(session.get().held).toEqual([60])

    noteOff(60, 'midi')
    expect(stopNote).toHaveBeenCalledWith(60)
    expect(session.get().held).toEqual([])
  })

  it('ignores releases of notes that are not held and notes out of range', () => {
    noteOff(60, 'a')
    noteOn(128, 'a')
    noteOn(-1, 'a')
    expect(startNote).not.toHaveBeenCalled()
    expect(stopNote).not.toHaveBeenCalled()
  })

  it('holds released notes while the sustain pedal is down', () => {
    setSustain(true)
    noteOn(60, 'midi')
    noteOff(60, 'midi')
    expect(stopNote).not.toHaveBeenCalled() // still ringing
    expect(session.get().held).toEqual([]) // but no longer held

    setSustain(false)
    expect(stopNote).toHaveBeenCalledWith(60)
  })

  it('does not cut a note that was struck again under the pedal', () => {
    setSustain(true)
    noteOn(60, 'midi')
    noteOff(60, 'midi')
    noteOn(60, 'midi') // held again
    setSustain(false)
    expect(stopNote).not.toHaveBeenCalled()
  })

  it('releases everything from one kind of source', () => {
    noteOn(60, 'pointer:1')
    noteOn(62, 'pointer:2')
    noteOn(64, 'midi')
    releaseSource('pointer')
    expect(session.get().held).toEqual([64])
  })

  it('silences everything on panic', () => {
    noteOn(60, 'a')
    panic()
    expect(stopAllNotes).toHaveBeenCalled()
    expect(session.get().held).toEqual([])
  })

  it('plays in the session tuning', () => {
    session.set({ tuning: { a4: 440, temperament: JUST_INTONATION, tonic: 0 } })
    noteOn(60, 'a', 1)
    expect(startNote).toHaveBeenCalledWith(60, expect.closeTo(264, 6), 1)
    session.set({
      tuning: { ...session.get().tuning, temperament: Array.from({ length: 12 }, (_, i) => 2 ** (i / 12)) },
    })
  })
})

describe('selecting mode', () => {
  beforeEach(() => {
    panic()
    session.set({ selecting: false, selection: [] })
  })

  it('leaves the selection alone unless selecting', () => {
    noteOn(60, 'a')
    expect(session.get().selection).toEqual([])
  })

  it('toggles the pitch class of each note played, from any input', () => {
    session.set({ selecting: true })
    noteOn(64, 'pointer:1')
    noteOn(60, 'keys')
    noteOn(79, 'midi') // G5: only the pitch class is kept
    expect(session.get().selection).toEqual([0, 4, 7])

    noteOff(64, 'pointer:1') // releasing changes nothing
    expect(session.get().selection).toEqual([0, 4, 7])

    noteOn(52, 'pointer:1') // E again, another octave: removed
    expect(session.get().selection).toEqual([0, 7])
  })
})

describe('key finder search', () => {
  const names = (chromas: number[], scope: FinderScope) => findKeys(chromas, scope).map((scale) => formatScale(scale))

  it('finds nothing until a note is picked', () => {
    expect(names([], 'all')).toEqual([])
  })

  it('lists keys with a picked tonic first', () => {
    // C E G B F#: G major and E minor both fit and both tonics are picked.
    expect(names([0, 4, 7, 11, 6], 'keys')).toEqual(['E minor', 'G major'])
    // C D E: tonics C, D, E picked come before F major and the rest.
    expect(names([0, 2, 4], 'keys')).toEqual(['C major', 'D minor', 'E minor', 'F major', 'G major', 'A minor'])
  })

  it('puts a scale that is exactly the picked notes at the top', () => {
    const cPentatonic = [0, 2, 4, 7, 9]
    expect(names(cPentatonic, 'all').slice(0, 5)).toEqual([
      'C major pentatonic',
      'D egyptian',
      'E man gong',
      'G ritusen',
      'A minor pentatonic',
    ])
  })

  it('widens with the scope', () => {
    const picked = [2, 4, 5, 7, 9, 11, 0] // the white keys
    expect(names(picked, 'keys')).toEqual(['C major', 'A minor'])
    expect(names(picked, 'modes')).toHaveLength(7)
    expect(names(picked, 'modes')).toContain('D dorian')
    expect(names([0, 1, 2], 'keys')).toEqual([]) // three notes a semitone apart
  })
})

describe('computer keyboard', () => {
  it('maps the home row to white keys from C and the row above to black keys', () => {
    expect(codeToMidi('KeyA', 3)).toBe(48) // C3
    expect(codeToMidi('KeyW', 3)).toBe(49) // C#3
    expect(codeToMidi('KeyJ', 3)).toBe(59) // B3
    expect(codeToMidi('KeyK', 3)).toBe(60) // C4
    expect(codeToMidi('Quote', 3)).toBe(65) // F4
    expect(codeToMidi('KeyA', 4)).toBe(60)
    expect(codeToMidi('KeyQ', 3)).toBeUndefined()
  })

  it('labels the on-screen keys it can play', () => {
    expect(midiToKeyLabel(48, 3)).toBe('A')
    expect(midiToKeyLabel(64, 3)).toBe(';')
    expect(midiToKeyLabel(47, 3)).toBeUndefined() // below the octave
    expect(midiToKeyLabel(66, 3)).toBeUndefined() // past the last key
  })

  it('moves octave and velocity within their limits', () => {
    expect(controlKey('KeyZ', 3, 0.8)).toEqual({ octave: 2 })
    expect(controlKey('KeyX', 3, 0.8)).toEqual({ octave: 4 })
    expect(controlKey('KeyZ', 0, 0.8)).toEqual({ octave: 0 })
    expect(controlKey('KeyX', 8, 0.8)).toEqual({ octave: 8 })
    expect(controlKey('KeyV', 3, 0.95)).toEqual({ velocity: 1 })
    expect(controlKey('KeyC', 3, 0.5)?.velocity).toBeCloseTo(0.5 - 20 / 127)
    expect(controlKey('KeyC', 3, 0.16)?.velocity).toBeCloseTo(20 / 127) // never silent
    expect(controlKey('KeyA', 3, 0.8)).toBeUndefined()
  })
})

describe('midi messages', () => {
  it('reads note on and off on any channel', () => {
    expect(parseMidiMessage([0x90, 60, 127])).toEqual({ type: 'noteOn', midi: 60, velocity: 1 })
    expect(parseMidiMessage([0x95, 60, 64])).toEqual({ type: 'noteOn', midi: 60, velocity: 64 / 127 })
    expect(parseMidiMessage([0x80, 60, 0])).toEqual({ type: 'noteOff', midi: 60 })
    expect(parseMidiMessage([0x90, 60, 0])).toEqual({ type: 'noteOff', midi: 60 }) // velocity 0
  })

  it('reads the sustain pedal and all-notes-off', () => {
    expect(parseMidiMessage([0xb0, 64, 127])).toEqual({ type: 'sustain', down: true })
    expect(parseMidiMessage([0xb0, 64, 0])).toEqual({ type: 'sustain', down: false })
    expect(parseMidiMessage([0xb0, 123, 0])).toEqual({ type: 'allNotesOff' })
  })

  it('ignores everything else', () => {
    expect(parseMidiMessage([0xb0, 1, 64])).toBeUndefined() // mod wheel
    expect(parseMidiMessage([0xe0, 0, 64])).toBeUndefined() // pitch bend
    expect(parseMidiMessage([0xf8])).toBeUndefined() // clock
    expect(parseMidiMessage(null)).toBeUndefined()
  })
})

describe('instruments', () => {
  it('samples every third note from A0 to C8', () => {
    expect(SAMPLE_NOTES).toHaveLength(30)
    expect(SAMPLE_NOTES[0]).toBe(21)
    expect(SAMPLE_NOTES.at(-1)).toBe(108)
  })

  it('picks the nearest sample, at most one semitone away in range', () => {
    expect(nearestSample(60)).toBe(60)
    expect(nearestSample(61)).toBe(60)
    expect(nearestSample(62)).toBe(63)
    for (let midi = 21; midi <= 108; midi++) {
      expect(SAMPLE_NOTES).toContain(nearestSample(midi))
      expect(Math.abs(nearestSample(midi) - midi)).toBeLessThanOrEqual(1)
    }
    expect(nearestSample(0)).toBe(21) // clamped below
    expect(nearestSample(127)).toBe(108) // and above
  })

  it('names sample files with flats', () => {
    expect(sampleFile(21)).toBe('A0.mp3')
    expect(sampleFile(63)).toBe('Eb4.mp3')
    expect(sampleFile(66)).toBe('Gb4.mp3')
    expect(sampleFile(108)).toBe('C8.mp3')
  })

  it('falls back to the default instrument for an unknown id', () => {
    expect(findInstrument('saw').id).toBe('saw')
    expect(findInstrument('nope').id).toBe('piano')
  })
})

describe('keyboard layout', () => {
  it('shows C1 to C8 when there is room', () => {
    expect(keyboardRange(1440, 3)).toEqual({ first: 24, last: 108 })
    expect(keyboardRange(4000, 3)).toEqual({ first: 24, last: 108 }) // never more
  })

  it('shortens the range on narrow screens and centres it on the octave', () => {
    expect(keyboardRange(375, 3)).toEqual({ first: 48, last: 72 }) // C3 to C5
    expect(keyboardRange(375, 5)).toEqual({ first: 72, last: 96 })
    expect(keyboardRange(100, 4)).toEqual({ first: 60, last: 72 }) // always one octave
    expect(keyboardRange(375, 8)).toEqual({ first: 84, last: 108 }) // kept on the keyboard
    expect(keyboardRange(375, 0)).toEqual({ first: 24, last: 48 })
  })

  it('knows the black keys', () => {
    expect([60, 61, 62, 63, 64, 65, 66].map(isBlackKey)).toEqual([false, true, false, true, false, false, true])
  })

  it('fills the width with white keys and centres black keys on the gaps', () => {
    const keys = layoutKeys(1500, 160, 3) // 7 octaves: 50 white keys of 30px
    const whites = keys.filter((key) => !key.black)
    const blacks = keys.filter((key) => key.black)
    expect(whites).toHaveLength(50)
    expect(blacks).toHaveLength(35)
    expect(whites[0]).toEqual({ midi: 24, black: false, x: 0, width: 30, height: 160 })
    expect(whites.at(-1)!.x + whites.at(-1)!.width).toBeCloseTo(1500)

    // C#1 straddles the line between C1 and D1 at x = 30.
    const cSharp = blacks[0]
    expect(cSharp.midi).toBe(25)
    expect(cSharp.x + cSharp.width / 2).toBeCloseTo(30)
    expect(cSharp.height).toBe(96)

    // White keys come first so black keys are drawn on top.
    expect(keys.findIndex((key) => key.black)).toBe(whites.length)
  })
})

describe('fretboard layout', () => {
  const standard = [40, 45, 50, 55, 59, 64] // E2 A2 D3 G3 B3 E4

  it('fits as many frets as the width allows, within limits', () => {
    expect(layoutFretboard(1440, standard).frets).toBe(24)
    expect(layoutFretboard(32 + 12 * 32, standard).frets).toBe(12)
    expect(layoutFretboard(100, standard).frets).toBe(5) // never fewer
  })

  it('has a spot for every string at every fret, sounding the right note', () => {
    const board = layoutFretboard(32 + 12 * 32, standard)
    expect(board.spots).toHaveLength(6 * 13)
    const at = (string: number, fret: number) =>
      board.spots.find((spot) => spot.string === string && spot.fret === fret)!
    expect(at(0, 0).midi).toBe(40) // open low E
    expect(at(0, 5).midi).toBe(45) // same as the open A string
    expect(at(5, 12).midi).toBe(76)
  })

  it('puts the lowest string at the bottom and the open column left of the nut', () => {
    const board = layoutFretboard(32 + 12 * 32, standard)
    expect(board.stringYs[0]).toBeGreaterThan(board.stringYs[5])
    const open = board.spots.find((spot) => spot.fret === 0)!
    expect(open.x + open.width).toBe(board.fretXs[0])
    expect(board.height).toBe(fretboardHeight(6))
    expect(fretboardHeight(7)).toBeGreaterThan(fretboardHeight(6))
  })

  it('marks the usual frets, doubling the octaves', () => {
    expect(MARKED_FRETS).toContain(12)
    expect(DOUBLE_MARKED_FRETS).toEqual([12, 24])
  })
})

describe('chord search', () => {
  const names = (text: string) => searchChords(text).types.map((type) => type.name)

  it('lists every chord type when nothing is typed', () => {
    expect(names('')).toHaveLength(CHORD_TYPES.length)
  })

  it('reads a full chord symbol, root and bass included', () => {
    const search = searchChords('F#m7b5/A')
    expect(search.types.map((type) => type.name)).toEqual(['half-diminished seventh'])
    expect(search.root && formatNote(search.root)).toBe('F#')
    expect(search.bass && formatNote(search.bass)).toBe('A')
    expect(names('Bb6/9')).toEqual(['six-nine'])
  })

  it('reads a symbol without a root, exact match first', () => {
    expect(names('m7b5')[0]).toBe('half-diminished seventh')
    expect(names('m7')[0]).toBe('minor seventh')
    expect(names('m7')).toContain('half-diminished seventh') // m7b5 starts with m7, so it follows
    expect(names('°7')[0]).toBe('diminished seventh')
  })

  it('finds chords by words from their names, ignoring case and hyphens', () => {
    expect(names('half diminished')).toEqual(['half-diminished seventh'])
    expect(names('Minor Major')).toEqual(['minor-major seventh'])
    expect(names('sharp eleven')).toEqual(['dominant seventh sharp eleven', 'major seventh sharp eleven'])
    expect(names('dominant ninth')).toEqual(['dominant ninth'])
    expect(names('zzz')).toEqual([])
  })
})

describe('icons', () => {
  it('are all drawn in the 960 unit Material Symbols square', () => {
    // Older Material Icons files use a 24 unit square; one of those would render as a speck.
    for (const [name, path] of Object.entries(ICONS)) {
      const numbers = path.match(/-?\d+(\.\d+)?/g)!.map(Number)
      expect(Math.max(...numbers.map(Math.abs)), name).toBeGreaterThan(100)
    }
  })
})

describe('masonry', () => {
  it('fits columns of a minimum width, never more than there are items', () => {
    expect(columnCount(1400, 480, 4, 5)).toBe(2)
    expect(columnCount(1500, 480, 4, 5)).toBe(3)
    expect(columnCount(1500, 480, 4, 2)).toBe(2) // only two modules: two wide columns
    expect(columnCount(300, 480, 4, 3)).toBe(1) // always at least one
  })

  it('puts each item under the shortest column, leftmost on a tie', () => {
    const { placements, columnHeights } = placeInColumns([300, 100, 50, 80], 2, 4)
    expect(placements.map((p) => [p.column, p.top])).toEqual([
      [0, 0],
      [1, 0],
      [1, 104],
      [1, 158],
    ])
    expect(columnHeights).toEqual([300, 238])
    expect(placements.map((p) => p.last)).toEqual([true, false, false, true])
  })

  it('stacks everything in one column', () => {
    const { placements } = placeInColumns([10, 20], 1, 4)
    expect(placements).toEqual([
      { column: 0, top: 0, last: false },
      { column: 0, top: 14, last: true },
    ])
  })
})

describe('progression model', () => {
  const cMajor = toScale('C major')

  it('reads the stored numerals, dropping anything unreadable', () => {
    expect(storedNumerals('I  V vi nope IV')).toEqual(['I', 'V', 'vi', 'IV'])
    expect(storedNumerals('')).toEqual([])
  })

  it('resolves numerals in the key, so the same progression moves with it', () => {
    const symbols = (tonic: string) =>
      resolveChords(['ii7', 'V7', 'Imaj7'], toNote(tonic))
        .map((entry) => formatChord(entry.chord))
        .join(' ')
    expect(symbols('C')).toBe('Dm7 G7 Cmaj7')
    expect(symbols('Bb')).toBe('Cm7 F7 Bbmaj7')
  })

  it('takes chords from a seven-note scale, or major on its tonic otherwise', () => {
    expect(formatScale(harmonyScale(toScale('D dorian')))).toBe('D dorian')
    expect(formatScale(harmonyScale(toScale('A minor pentatonic')))).toBe('A major')
    expect(formatScale(harmonyScale(undefined))).toBe('C major')
  })

  it('voices chords with a bass note under smoothly moving upper voices', () => {
    const chords = resolveChords(['I', 'IV', 'V'], toNote('C')).map((entry) => entry.chord)
    expect(voiceChords(chords, true)).toEqual([
      [36, 60, 64, 67], // C2 | C4 E4 G4
      [41, 60, 65, 69], // F2 | C4 F4 A4
      [43, 59, 62, 67], // G2 | B3 D4 G4
    ])
    expect(voiceChords(chords, false)[1]).toEqual([41, 65, 69, 72]) // root position F
  })

  it('offers in-key, borrowed, and secondary dominant chords', () => {
    const triads = paletteChords(cMajor, 3)
    expect(triads.inKey.map((entry) => entry.numeral)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'])
    expect(triads.borrowed.map((entry) => entry.numeral)).toEqual(['i', 'ii°', 'bIII', 'iv', 'v', 'bVI', 'bVII'])
    expect(triads.secondary.map((entry) => `${entry.numeral}=${entry.symbol}`)).toEqual([
      'V7/ii=A7',
      'V7/iii=B7',
      'V7/IV=C7',
      'V7/V=D7',
      'V7/vi=E7',
    ])
    // In a minor key, the borrowing goes the other way.
    const minor = paletteChords(toScale('A minor'), 3)
    expect(minor.borrowed.map((entry) => entry.numeral)).toContain('IV')
    expect(paletteChords(cMajor, 4).inKey[4].numeral).toBe('V7')
  })
})

describe('sequencer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    panic()
    vi.clearAllMocks()
  })

  it('plays each step in turn, marks its chord, loops, and stops cleanly', async () => {
    const { playSequence, sequenceState, stopSequence } = await import('./sequencer.ts')
    const chords = resolveChords(['I', 'V'], toNote('C')).map((entry) => entry.chord)
    const steps = chords.map((chord, index) => ({ chord, midis: [60 + index * 7] }))
    let loop = true
    playSequence({ steps: () => steps, stepMs: () => 500, loop: () => loop })

    expect(sequenceState.get()).toEqual({ playing: true, step: 0 })
    expect(session.get().held).toEqual([60])
    expect(formatChord(session.get().chord!)).toBe('C')

    vi.advanceTimersByTime(500)
    expect(sequenceState.get().step).toBe(1)
    expect(session.get().held).toEqual([67])

    vi.advanceTimersByTime(500) // loops back
    expect(sequenceState.get().step).toBe(0)

    loop = false
    vi.advanceTimersByTime(1000) // plays step 1, then ends
    expect(sequenceState.get()).toEqual({ playing: false, step: undefined })
    expect(session.get().held).toEqual([])
    expect(session.get().chord).toBeUndefined()

    playSequence({ steps: () => steps, stepMs: () => 500, loop: () => true }, 1)
    expect(sequenceState.get().step).toBe(1)
    stopSequence()
    expect(session.get().held).toEqual([])
    vi.useRealTimers()
  })
})
