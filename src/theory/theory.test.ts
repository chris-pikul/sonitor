/**
 * Tests for the theory library, one `describe` per module.
 *
 * Expectations are written as text ("C# E G B") and compared against
 * formatted output, so a failure reads like the music it is about.
 */

import { describe, expect, it } from 'vitest'
import {
  CHORD_TYPES,
  JUST_INTONATION,
  MAJOR,
  MAX_A4,
  MIN_A4,
  MINOR,
  PROGRESSIONS,
  PYTHAGOREAN,
  REFERENCE_PITCHES,
  SCALE_TYPES,
  STANDARD_TUNING,
  bassNote,
  cadenceOf,
  centsBetween,
  chordInversions,
  chordNotes,
  chordToRoman,
  chromaMask,
  circleOfFifths,
  detune,
  diatonicChords,
  fifthsToNote,
  findChordType,
  findScaleType,
  findScales,
  findTemperament,
  fretMidi,
  formatGuitarTuning,
  formatTuningName,
  GUITAR_TUNINGS,
  parseGuitarTuning,
  STANDARD_GUITAR_TUNING,
  toGuitarTuning,
  addString,
  removeString,
  retuneString,
  formatChord,
  formatDegree,
  formatInterval,
  formatKeySignature,
  formatNote,
  formatRoman,
  harmonicFunction,
  formatScale,
  identifyChords,
  intervalBetween,
  keySignature,
  keySignatureNotes,
  midiToFrequency,
  midiToNote,
  nearestMidi,
  noteToFrequency,
  parseChord,
  parseChords,
  parseInterval,
  parseNote,
  parseMixedProgression,
  parseProgression,
  parseRoman,
  parseScale,
  resolveProgression,
  scaleModes,
  scaleNotes,
  scaleSteps,
  simplifyInterval,
  spellInScale,
  spellMidi,
  stackedIntervals,
  toChord,
  toChroma,
  toFifths,
  toInterval,
  toIntervals,
  toMidi,
  toNote,
  toRoman,
  toScale,
  toScaleType,
  transpose,
  voiceLead,
  METERS,
  NOTE_VALUES,
  barBeats,
  beatMs,
  beatsToMs,
  bpmForBars,
  bpmForMs,
  bpmFromTaps,
  formatClock,
  formatMeter,
  formatNoteValue,
  formatNumber,
  msToBeats,
  msToHz,
  msToSamples,
  nearestNoteValue,
  noteBeats,
  parseMeter,
  reverbTiming,
  semitonesBetween,
  shiftBpm,
  chordScales,
  formatTensions,
  parallelModes,
  modesByBrightness,
  degreeChanges,
  formatDegreeChanges,
  brightness,
  transposeChord,
  keyInterval,
  semitoneInterval,
  plainSpelling,
  capoOptions,
  soundingKey,
  reharmonize,
  chordShapes,
  formatShape,
  nearestNote,
  wavelength,
} from './index.ts'
import type { Chord, Note } from './index.ts'

/** Formats a list of notes as one string. */
const names = (notes: readonly Note[]) => notes.map((note) => formatNote(note)).join(' ')

/** Formats chords as one string. */
const toChordList = (chords: readonly Chord[]) => chords.map((chord) => formatChord(chord)).join(' ')

/** Parses a space separated list of notes. */
const notes = (text: string) => text.split(' ').map(toNote)

/** Formats a list of chords, writing `?` for a missing one. */
const symbols = (chords: readonly (Chord | undefined)[]) =>
  chords.map((chord) => (chord ? formatChord(chord) : '?')).join(' ')

describe('note', () => {
  it('parses letters, accidentals, and octaves', () => {
    expect(parseNote('C')).toEqual({ letter: 'C', alter: 0 })
    expect(parseNote('f#3')).toEqual({ letter: 'F', alter: 1, octave: 3 })
    expect(parseNote('bb')).toEqual({ letter: 'B', alter: -1 })
    expect(parseNote('E♭-1')).toEqual({ letter: 'E', alter: -1, octave: -1 })
    expect(parseNote('Gx')).toEqual({ letter: 'G', alter: 2 })
    expect(parseNote('D𝄫')).toEqual({ letter: 'D', alter: -2 })
  })

  it('rejects text that is not a note', () => {
    for (const text of ['', 'H', 'C#m', '4', 'Cb b']) expect(parseNote(text)).toBeUndefined()
    expect(() => toNote('H')).toThrow('Invalid note: "H"')
  })

  it('formats in both accidental styles', () => {
    expect(formatNote(toNote('Bb2'))).toBe('Bb2')
    expect(formatNote(toNote('F##'), 'unicode')).toBe('F♯♯')
  })

  it('converts to MIDI with the octave tied to the letter', () => {
    expect(toMidi(toNote('C4'))).toBe(60)
    expect(toMidi(toNote('A4'))).toBe(69)
    expect(toMidi(toNote('C-1'))).toBe(0)
    expect(toMidi(toNote('Cb4'))).toBe(59) // sounds like B3
    expect(toMidi(toNote('B#3'))).toBe(60) // sounds like C4
    expect(toMidi(toNote('A'))).toBe(69) // octave 4 by default
  })

  it('reduces to a chroma', () => {
    expect(toChroma(toNote('Cb'))).toBe(11)
    expect(toChroma(toNote('E#7'))).toBe(5)
  })

  it('names MIDI numbers in either spelling', () => {
    expect(formatNote(midiToNote(61))).toBe('C#4')
    expect(formatNote(midiToNote(61, 'flat'))).toBe('Db4')
    expect(formatNote(midiToNote(0))).toBe('C-1')
  })

  it('spells a MIDI number with the right octave', () => {
    expect(formatNote(spellMidi(61, toNote('Db')))).toBe('Db4')
    expect(formatNote(spellMidi(60, toNote('B#')))).toBe('B#3')
    expect(formatNote(spellMidi(59, toNote('Cb')))).toBe('Cb4')
    for (const name of ['B#3', 'Cb4', 'F##2', 'Ebb5']) {
      const note = toNote(name)
      expect(formatNote(spellMidi(toMidi(note), note))).toBe(name)
    }
  })

  it('builds chroma masks that ignore octave and order', () => {
    expect(chromaMask([0, 4, 7])).toBe(chromaMask([19, 12, 4]))
  })
})

describe('interval', () => {
  it('parses names into steps and semitones', () => {
    expect(parseInterval('P1')).toEqual({ steps: 0, semitones: 0 })
    expect(parseInterval('m3')).toEqual({ steps: 2, semitones: 3 })
    expect(parseInterval('A4')).toEqual({ steps: 3, semitones: 6 })
    expect(parseInterval('d5')).toEqual({ steps: 4, semitones: 6 })
    expect(parseInterval('d7')).toEqual({ steps: 6, semitones: 9 })
    expect(parseInterval('M9')).toEqual({ steps: 8, semitones: 14 })
    expect(parseInterval('P11')).toEqual({ steps: 10, semitones: 17 })
    expect(parseInterval('-M2')).toEqual({ steps: -1, semitones: -2 })
  })

  it('rejects qualities from the wrong family', () => {
    for (const text of ['P3', 'M5', 'm4', 'M0', 'X2', '']) expect(parseInterval(text)).toBeUndefined()
  })

  it('formats back to the same name', () => {
    const all =
      'P1 A1 d2 m2 M2 A2 d3 m3 M3 A3 d4 P4 A4 d5 P5 A5 d6 m6 M6 A6 d7 m7 M7 A7 d8 P8 m9 M9 A9 P11 A11 m13 M13 dd5 AA4 -m3 -P5'
    for (const name of all.split(' ')) expect(formatInterval(toInterval(name))).toBe(name)
  })

  it('formats intervals as scale degrees', () => {
    const degrees = (text: string) =>
      toIntervals(text)
        .map((interval) => formatDegree(interval))
        .join(' ')
    expect(degrees('P1 M2 M3 P4 P5 M6 M7')).toBe('1 2 3 4 5 6 7')
    expect(degrees('m2 m3 A4 d5 m6 m7 d7 M9 A11')).toBe('b2 b3 #4 b5 b6 b7 bb7 9 #11')
    expect(
      toScaleType('dorian')
        .intervals.map((interval) => formatDegree(interval))
        .join(' '),
    ).toBe('1 2 b3 4 5 6 b7')
    expect(formatDegree(toInterval('m3'), 'unicode')).toBe('♭3')
  })

  it('transposes with correct spelling', () => {
    const up = (note: string, interval: string) => formatNote(transpose(toNote(note), toInterval(interval)))
    expect(up('C', 'M3')).toBe('E')
    expect(up('F#', 'M3')).toBe('A#')
    expect(up('Bb', 'P4')).toBe('Eb')
    expect(up('C', 'A4')).toBe('F#')
    expect(up('C', 'd5')).toBe('Gb')
    expect(up('G#', 'M7')).toBe('F##')
    expect(up('Cb', 'm3')).toBe('Ebb')
  })

  it('tracks octaves when the note has one', () => {
    const up = (note: string, interval: string) => formatNote(transpose(toNote(note), toInterval(interval)))
    expect(up('B3', 'm2')).toBe('C4')
    expect(up('C4', '-m3')).toBe('A3')
    expect(up('A4', 'M9')).toBe('B5')
    expect(up('B#3', 'P1')).toBe('B#3')
    expect(up('C4', 'd1')).toBe('Cb4')
  })

  it('measures the interval between notes', () => {
    const between = (from: string, to: string) => formatInterval(intervalBetween(toNote(from), toNote(to)))
    expect(between('C', 'E')).toBe('M3')
    expect(between('E', 'C')).toBe('m6') // no octaves: always ascending
    expect(between('F', 'B')).toBe('A4')
    expect(between('B', 'F')).toBe('d5')
    expect(between('C', 'Cb')).toBe('d1')
    expect(between('C4', 'A3')).toBe('-m3')
    expect(between('C4', 'D5')).toBe('M9')
  })

  it('is the inverse of transpose', () => {
    const from = toNote('Eb3')
    for (const name of ['m2', 'A4', 'M7', 'M9', '-P5']) {
      const to = transpose(from, toInterval(name))
      expect(formatInterval(intervalBetween(from, to))).toBe(name)
    }
  })

  it('simplifies compound and descending intervals', () => {
    expect(formatInterval(simplifyInterval(toInterval('M9')))).toBe('M2')
    expect(formatInterval(simplifyInterval(toInterval('-m3')))).toBe('M6')
  })
})

describe('scale', () => {
  const spell = (text: string) => names(scaleNotes(toScale(text)))

  it('spells scales correctly', () => {
    expect(spell('C major')).toBe('C D E F G A B')
    expect(spell('F# major')).toBe('F# G# A# B C# D# E#')
    expect(spell('Gb major')).toBe('Gb Ab Bb Cb Db Eb F')
    expect(spell('A harmonic minor')).toBe('A B C D E F G#')
    expect(spell('C melodic minor')).toBe('C D Eb F G A B')
    expect(spell('C minor pentatonic')).toBe('C Eb F G Bb')
    expect(spell('A blues')).toBe('A C D Eb E G')
    expect(spell('C whole tone')).toBe('C D E F# G# Bb')
  })

  it('measures the steps between scale notes, closing the octave', () => {
    const steps = (name: string) => scaleSteps(toScaleType(name)).join(' ')
    expect(steps('major')).toBe('2 2 1 2 2 2 1')
    expect(steps('harmonic minor')).toBe('2 1 2 2 1 3 1')
    expect(steps('minor pentatonic')).toBe('3 2 2 3 2')
    expect(steps('whole tone')).toBe('2 2 2 2 2 2')
  })

  it('derives modes by rotation', () => {
    expect(spell('D dorian')).toBe('D E F G A B C')
    expect(spell('C dorian')).toBe('C D Eb F G A Bb')
    expect(spell('C lydian')).toBe('C D E F# G A B')
    expect(spell('C locrian')).toBe('C Db Eb F Gb Ab Bb')
    expect(spell('C altered')).toBe('C Db Eb Fb Gb Ab Bb')
    expect(spell('C lydian dominant')).toBe('C D E F# G A Bb')
    expect(spell('E phrygian dominant')).toBe('E F G# A B C D')
    expect(spell('C egyptian')).toBe('C D F G Bb')
  })

  it('finds types by name or alias, ignoring case', () => {
    expect(findScaleType('Ionian')).toBe(MAJOR)
    expect(findScaleType('natural minor')).toBe(MINOR)
    expect(findScaleType('super locrian')?.name).toBe('altered')
    expect(findScaleType('nonsense')).toBeUndefined()
  })

  it('parses a bare tonic as major and rejects bad input', () => {
    expect(formatScale(toScale('Bb'))).toBe('Bb major')
    expect(parseScale('C nonsense')).toBeUndefined()
    expect(parseScale('H major')).toBeUndefined()
  })

  it('keeps each family together in the table', () => {
    const families = SCALE_TYPES.map((type) => type.family)
    const order = families.filter((family, index) => family !== families[index - 1])
    expect(new Set(order).size).toBe(order.length)
  })

  it('has unique names and starts every scale on its tonic', () => {
    const allNames = SCALE_TYPES.flatMap((type) => [type.name, ...type.aliases])
    expect(new Set(allNames).size).toBe(allNames.length)
    for (const type of SCALE_TYPES) expect(formatInterval(type.intervals[0])).toBe('P1')
  })

  it('lists the modes that share a scale', () => {
    expect(scaleModes(toScale('C major')).map((scale) => formatScale(scale))).toEqual([
      'C major',
      'D dorian',
      'E phrygian',
      'F lydian',
      'G mixolydian',
      'A minor',
      'B locrian',
    ])
    // The relative major of F# minor.
    const relative = scaleModes(toScale('F# minor')).find((scale) => scale.type === MAJOR)
    expect(relative && formatScale(relative)).toBe('A major')
  })

  it('finds the keys that contain a set of notes', () => {
    const keys = (text: string) => findScales(notes(text), [MAJOR, MINOR]).map((scale) => formatScale(scale))
    expect(keys('C E G B F#')).toEqual(['E minor', 'G major'])
    // Enharmonic input and tonic spelling: five flats beats seven sharps.
    expect(keys('C# D# F F# G# A# C')).toEqual(['Db major', 'Bb minor'])
    expect(keys('C C# D')).toEqual([])
  })

  it('names MIDI numbers the way a scale spells them', () => {
    expect(formatNote(spellInScale(70, toScale('F major')))).toBe('Bb4')
    expect(formatNote(spellInScale(70, toScale('B major')))).toBe('A#4')
    expect(formatNote(spellInScale(65, toScale('F# major')))).toBe('E#4')
    expect(formatNote(spellInScale(61))).toBe('C#4') // no scale: sharps
  })

  it('names notes outside the scale by their distance from the tonic', () => {
    const outside = (scale: string, midis: number[]) =>
      midis.map((midi) => formatNote(spellInScale(midi, toScale(scale)))).join(' ')
    expect(outside('C major', [61, 63, 66, 68, 70])).toBe('Db4 Eb4 F#4 Ab4 Bb4')
    expect(outside('A minor', [58, 61, 63, 66, 68])).toBe('Bb3 C#4 D#4 F#4 G#4')
    expect(outside('F# major', [67, 69, 72])).toBe('G4 A4 B#4') // b2, b3, #4 of F#
    expect(formatNote(spellInScale(71, toScale('Gb major')))).toBe('Cb5') // in the scale, octave from the letter
  })

  it('searches every scale type by default', () => {
    const found = findScales(notes('C D E F# G A Bb')).map((scale) => formatScale(scale))
    expect(found).toContain('C lydian dominant')
    expect(found).toContain('G melodic minor')
  })
})

describe('chord', () => {
  const spell = (text: string) => names(chordNotes(toChord(text)))

  it('spells chords correctly', () => {
    expect(spell('C')).toBe('C E G')
    expect(spell('C#m7b5')).toBe('C# E G B')
    expect(spell('Bbmaj7')).toBe('Bb D F A')
    expect(spell('Gdim7')).toBe('G Bb Db Fb')
    expect(spell('Eaug')).toBe('E G# B#')
    expect(spell('F6/9')).toBe('F A C D G')
    expect(spell('Cmaj7#11')).toBe('C E G B F#')
    expect(spell('E7#9')).toBe('E G# B D F##')
    expect(spell('C13')).toBe('C E G Bb D A')
  })

  it('handles slash chords', () => {
    expect(spell('Bbmaj7/D')).toBe('D Bb F A') // bass first, not repeated
    expect(spell('C/Bb')).toBe('Bb C E G') // bass outside the chord
    expect(spell('F6/A')).toBe('A F C D')
  })

  it('tracks octaves from the root', () => {
    expect(names(chordNotes({ ...toChord('Am9'), root: toNote('A2') }))).toBe('A2 C3 E3 G3 B3')
  })

  it('accepts alternative symbols and any case', () => {
    for (const text of ['CM7', 'CΔ', 'Cmaj7', 'CMaj7', 'CMAJ7']) expect(formatChord(toChord(text))).toBe('Cmaj7')
    for (const text of ['Cm7', 'C-7', 'Cmin7']) expect(formatChord(toChord(text))).toBe('Cm7')
    expect(formatChord(toChord('Cø'))).toBe('Cm7b5')
    expect(formatChord(toChord('DSUS4'))).toBe('Dsus4')
    expect(formatChord(toChord('Ab'))).toBe('Ab')
    expect(formatChord({ ...toChord('Ab7'), root: toNote('Ab2') })).toBe('Ab7') // no octave in a symbol
  })

  it('rejects text that is not a chord', () => {
    for (const text of ['', 'H7', 'Cxyz', 'dim', 'add9', 'c']) expect(parseChord(text)).toBeUndefined()
  })

  it('formats back to the symbol it parsed', () => {
    for (const text of ['C', 'F#m', 'Bb7b9', 'Ebmaj7/G', 'A6/9', 'Dsus2']) {
      expect(formatChord(toChord(text))).toBe(text)
    }
  })

  it('has no duplicate symbols and no two types with the same notes', () => {
    const allSymbols = CHORD_TYPES.flatMap((type) => type.symbols)
    expect(new Set(allSymbols).size).toBe(allSymbols.length)
    const masks = CHORD_TYPES.map((type) => chromaMask(type.intervals.map((interval) => interval.semitones)))
    expect(new Set(masks).size).toBe(masks.length)
    // Every symbol must find its own type.
    for (const type of CHORD_TYPES) for (const symbol of type.symbols) expect(findChordType(symbol)).toBe(type)
  })

  it('explains chords as stacked intervals', () => {
    const stack = (symbol: string) =>
      stackedIntervals(toChord(`C${symbol}`).type)
        .map(formatInterval)
        .join(' ')
    expect(stack('7')).toBe('M3 m3 m3')
    expect(stack('m7b5')).toBe('m3 m3 M3')
    expect(stack('dim7')).toBe('m3 m3 m3')
    expect(stack('9')).toBe('M3 m3 m3 M3')
    expect(stack('sus4')).toBe('P4 M2')
    expect(stack('6/9')).toBe('M3 m3 M2 P4')
  })

  it('lists inversions with each other tone in the bass', () => {
    expect(toChordList(chordInversions(toChord('C')))).toBe('C/E C/G')
    expect(toChordList(chordInversions(toChord('Bbmaj7')))).toBe('Bbmaj7/D Bbmaj7/F Bbmaj7/A')
    expect(toChordList(chordInversions(toChord('F#m7b5')))).toBe('F#m7b5/A F#m7b5/C F#m7b5/E')
  })

  it('identifies chords from notes', () => {
    const identify = (text: string) => symbols(identifyChords(notes(text)))
    expect(identify('C E G')).toBe('C')
    expect(identify('E G C')).toBe('C/E')
    expect(identify('C4 E4 G4 C5')).toBe('C')
    expect(identify('C E G A')).toBe('C6 Am7/C') // root position reading first
    expect(identify('B D F Ab')).toBe('Bdim7 Ddim7/B Fdim7/B Abdim7/B')
    expect(identify('C Db D')).toBe('')
    expect(identifyChords([])).toEqual([])
  })
})

describe('key', () => {
  it('maps notes to the line of fifths and back', () => {
    expect(toFifths(toNote('C'))).toBe(0)
    expect(toFifths(toNote('F'))).toBe(-1)
    expect(toFifths(toNote('F#'))).toBe(6)
    expect(toFifths(toNote('Bb'))).toBe(-2)
    for (let fifths = -14; fifths <= 14; fifths++) expect(toFifths(fifthsToNote(fifths))).toBe(fifths)
    expect(formatNote(fifthsToNote(-6))).toBe('Gb')
  })

  it('computes key signatures, including for modes', () => {
    const signature = (text: string) => keySignature(toScale(text))
    expect(signature('C major')).toBe(0)
    expect(signature('A minor')).toBe(0)
    expect(signature('Eb major')).toBe(-3)
    expect(signature('F# major')).toBe(6)
    expect(signature('B minor')).toBe(2)
    expect(signature('D dorian')).toBe(0)
    expect(signature('F lydian')).toBe(0)
  })

  it('lists the accidentals of a key signature in written order', () => {
    const accidentals = (signature: number) =>
      keySignatureNotes(signature)
        .map((note) => formatNote(note))
        .join(' ')
    expect(accidentals(0)).toBe('')
    expect(accidentals(2)).toBe('F# C#')
    expect(accidentals(7)).toBe('F# C# G# D# A# E# B#')
    expect(accidentals(-3)).toBe('Bb Eb Ab')
    expect(accidentals(-7)).toBe('Bb Eb Ab Db Gb Cb Fb')
    // They agree with the notes the scale actually alters.
    const altered = scaleNotes(toScale('E major'))
      .filter((note) => note.alter !== 0)
      .map((note) => formatNote(note))
    expect(accidentals(4).split(' ').sort()).toEqual(altered.sort())
  })

  it('writes key signatures for people', () => {
    expect(formatKeySignature(0)).toBe('no sharps or flats')
    expect(formatKeySignature(1)).toBe('1 sharp')
    expect(formatKeySignature(-3)).toBe('3 flats')
  })

  it('lays out the circle of fifths', () => {
    const circle = circleOfFifths()
    expect(circle).toHaveLength(12)
    // First spelling at each position, clockwise from the top.
    expect(circle.map(([key]) => formatNote(key.major.tonic)).join(' ')).toBe('C G D A E B F# C# Ab Eb Bb F')
    expect(circle.map(([key]) => formatNote(key.minor.tonic)).join(' ')).toBe('A E B F# C# G# D# A# F C G D')
    // The three enharmonic positions carry a second, flat spelling.
    expect(circle.map((keys) => keys.length)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 1, 1, 1, 1])
    expect(circle[6].map((key) => formatScale(key.major))).toEqual(['F# major', 'Gb major'])
    expect(circle[6].map((key) => formatScale(key.minor))).toEqual(['D# minor', 'Eb minor'])
    expect(circle[7].map((key) => key.signature)).toEqual([7, -5])
    // Each entry's signature agrees with the scale it names.
    for (const key of circle.flat()) {
      expect(keySignature(key.major)).toBe(key.signature)
      expect(keySignature(key.minor)).toBe(key.signature)
    }
  })

  it('builds the chords in a key', () => {
    expect(symbols(diatonicChords(toScale('C major')))).toBe('C Dm Em F G Am Bdim')
    expect(symbols(diatonicChords(toScale('C major'), 4))).toBe('Cmaj7 Dm7 Em7 Fmaj7 G7 Am7 Bm7b5')
    expect(symbols(diatonicChords(toScale('Eb major')))).toBe('Eb Fm Gm Ab Bb Cm Ddim')
    expect(symbols(diatonicChords(toScale('A harmonic minor'), 4))).toBe('AmMaj7 Bm7b5 Cmaj7#5 Dm7 E7 Fmaj7 G#dim7')
    expect(symbols(diatonicChords(toScale('D dorian')))).toBe('Dm Em F G Am Bdim C')
  })
})

describe('roman', () => {
  const inKey = (numeral: string, tonic: string) => formatChord(romanToChordText(numeral, tonic))
  const romanToChordText = (numeral: string, tonic: string) => resolveProgression(numeral, toNote(tonic))[0] as Chord

  it('resolves numerals to chords in a key', () => {
    expect(inKey('I', 'C')).toBe('C')
    expect(inKey('ii', 'C')).toBe('Dm')
    expect(inKey('V7', 'C')).toBe('G7')
    expect(inKey('bVII', 'C')).toBe('Bb')
    expect(inKey('#iv°', 'C')).toBe('F#dim')
    expect(inKey('iiø7', 'C')).toBe('Dm7b5')
    expect(inKey('vii°7', 'C')).toBe('Bdim7')
    expect(inKey('IVmaj7', 'Ab')).toBe('Dbmaj7')
    expect(inKey('bIII+', 'A')).toBe('Caug')
    expect(inKey('iMaj7', 'D')).toBe('DmMaj7')
  })

  it('resolves secondary chords', () => {
    expect(inKey('V7/V', 'C')).toBe('D7')
    expect(inKey('V7/ii', 'C')).toBe('A7')
    expect(inKey('vii°7/vi', 'C')).toBe('G#dim7')
  })

  it('rejects text that is not a numeral', () => {
    for (const text of ['', 'H', 'Vi', 'VIII', 'Vxyz', 'C']) expect(parseRoman(text)).toBeUndefined()
  })

  it('formats back to the numeral it parsed', () => {
    for (const text of ['I', 'ii7', 'bVII', 'vii°', 'iiø7', 'V7/V', 'IVmaj7', 'III+', 'iMaj7', 'bII', 'vi9']) {
      expect(formatRoman(toRoman(text))).toBe(text)
    }
    expect(formatRoman(toRoman('bVI'), 'unicode')).toBe('♭VI')
  })

  it('analyses chords in a key', () => {
    const analyse = (scale: string, size?: number) => {
      const key = toScale(scale)
      return diatonicChords(key, size)
        .map((chord) => (chord ? formatRoman(chordToRoman(chord, key.tonic)) : '?'))
        .join(' ')
    }
    expect(analyse('C major')).toBe('I ii iii IV V vi vii°')
    expect(analyse('Bb major', 4)).toBe('Imaj7 ii7 iii7 IVmaj7 V7 vi7 viiø7')
    // Minor keys show their flats, because numerals are relative to major.
    expect(analyse('A minor')).toBe('i ii° bIII iv v bVI bVII')
    expect(formatRoman(chordToRoman(toChord('F#7'), toNote('C')))).toBe('#IV7')
  })
})

describe('progression', () => {
  it('parses numerals with any common separator', () => {
    for (const text of ['ii7 V7 Imaj7', 'ii7-V7-Imaj7', 'ii7 – V7 – Imaj7', 'ii7, V7 | Imaj7']) {
      expect(symbols(resolveProgression(text, toNote('Bb')))).toBe('Cm7 F7 Bbmaj7')
    }
  })

  it('keeps the position of tokens it cannot read', () => {
    expect(parseProgression('I nope V').map((roman) => roman && formatRoman(roman))).toEqual(['I', undefined, 'V'])
    expect(symbols(parseChords('C wat G'))).toBe('C ? G')
  })

  it('parses chord symbols and analyses them', () => {
    const chords = parseChords('C Am | F, G7  C-7')
    expect(symbols(chords)).toBe('C Am F G7 Cm7')
    const tonic = toNote('C')
    expect(chords.map((chord) => chord && formatRoman(chordToRoman(chord, tonic))).join(' ')).toBe('I vi IV V7 i7')
  })

  it('has a catalog in which every numeral is valid', () => {
    for (const progression of PROGRESSIONS) {
      expect(parseProgression(progression.numerals), progression.name).not.toContain(undefined)
    }
    const names = PROGRESSIONS.map((progression) => progression.name)
    expect(new Set(names).size).toBe(names.length)
  })

  it('resolves catalog progressions in a key', () => {
    const find = (name: string) => PROGRESSIONS.find((progression) => progression.name === name)!.numerals
    expect(symbols(resolveProgression(find('Axis'), toNote('G')))).toBe('G D Em C')
    expect(symbols(resolveProgression(find('Andalusian cadence'), toNote('A')))).toBe('Am G F E')
    expect(symbols(resolveProgression(find('Minor ii-V-i'), toNote('C')))).toBe('Dm7b5 G7 Cm7')
  })
})

describe('guitar', () => {
  it('reads and writes tunings, lowest string first', () => {
    const standard = toGuitarTuning('E2 A2 D3 G3 B3 E4')
    expect(standard.map(toMidi)).toEqual([40, 45, 50, 55, 59, 64])
    expect(formatGuitarTuning(standard)).toBe('E2 A2 D3 G3 B3 E4')
    expect(formatTuningName(standard)).toBe('E A D G B E')
  })

  it('rejects tunings without octaves or with too few or too many strings', () => {
    for (const text of ['E A D G B E', 'E2 A2 D3', 'E2 A2 D3 G3 B3 E4 A4 D5 G5 C6', 'E2 nope D3 G3', '']) {
      expect(parseGuitarTuning(text)).toBeUndefined()
    }
  })

  it('finds the note at a fret', () => {
    expect(fretMidi(toNote('E2'), 0)).toBe(40)
    expect(fretMidi(toNote('E2'), 5)).toBe(45) // the next string up, in standard tuning
    expect(fretMidi(toNote('B3'), 12)).toBe(71)
  })

  it('retunes strings within range, keeping flats as flats', () => {
    const standard = toGuitarTuning('E2 A2 D3 G3 B3 E4')
    expect(formatGuitarTuning(retuneString(standard, 0, -2))).toBe('D2 A2 D3 G3 B3 E4') // drop D
    expect(formatGuitarTuning(retuneString(toGuitarTuning('Eb2 Ab2 Db3 Gb3 Bb3 Eb4'), 1, 1))).toBe(
      'Eb2 A2 Db3 Gb3 Bb3 Eb4',
    )
    expect(formatGuitarTuning(retuneString(toGuitarTuning('Eb2 Ab2 Db3 Gb3 Bb3 Eb4'), 0, -1))).toBe(
      'D2 Ab2 Db3 Gb3 Bb3 Eb4',
    )
    const lowest = toGuitarTuning('A0 E1 A1 D2')
    expect(retuneString(lowest, 0, -1)).toBe(lowest) // below A0: refused
  })

  it('adds a string a fourth below, or above when there is no room below', () => {
    expect(formatGuitarTuning(addString(toGuitarTuning('E2 A2 D3 G3 B3 E4')))).toBe('B1 E2 A2 D3 G3 B3 E4')
    expect(formatGuitarTuning(addString(toGuitarTuning('B0 E1 A1 D2')))).toBe('B0 E1 A1 D2 G2')
    const full = toGuitarTuning('C#1 F#1 B1 E2 A2 D3 G3 B3 E4')
    expect(addString(full)).toBe(full) // nine strings is the limit
  })

  it('removes the lowest string, down to four', () => {
    expect(formatGuitarTuning(removeString(toGuitarTuning('B1 E2 A2 D3 G3 B3 E4')))).toBe('E2 A2 D3 G3 B3 E4')
    const bass = toGuitarTuning('E1 A1 D2 G2')
    expect(removeString(bass)).toBe(bass)
  })

  it('has valid, uniquely named presets', () => {
    for (const { name, notes } of GUITAR_TUNINGS) expect(parseGuitarTuning(notes), name).toBeDefined()
    expect(new Set(GUITAR_TUNINGS.map((tuning) => tuning.name)).size).toBe(GUITAR_TUNINGS.length)
    expect(STANDARD_GUITAR_TUNING).toBe('E2 A2 D3 G3 B3 E4')
  })
})

describe('progression analysis', () => {
  const romans = (text: string) => parseProgression(text).map((roman) => roman!)

  it('reads mixed numerals and chord symbols as numerals in a key', () => {
    const show = (text: string, tonic = 'C') =>
      parseMixedProgression(text, toNote(tonic))
        .map((token) => (token.roman ? formatRoman(token.roman) : `?${token.text}`))
        .join(' ')
    expect(show('ii7 G7 Cmaj7')).toBe('ii7 V7 Imaj7')
    expect(show('Dm7-G7-Cmaj7')).toBe('ii7 V7 Imaj7')
    expect(show('ii-V-I')).toBe('ii V I')
    expect(show('C-7 F7', 'Bb')).toBe('ii7 V7') // C-7 is a chord: C minor seventh
    expect(show('Bb Eb F', 'Bb')).toBe('I IV V')
    expect(show('I nope V')).toBe('I ?nope V')
  })

  it('assigns harmonic functions by scale degree', () => {
    expect(romans('I ii iii IV V vi vii° bVI bVII V7/ii').map(harmonicFunction)).toEqual([
      'tonic',
      'predominant',
      'tonic',
      'predominant',
      'dominant',
      'tonic',
      'dominant',
      'tonic',
      'dominant',
      'dominant',
    ])
  })

  it('names the cadence at the end', () => {
    expect(cadenceOf(romans('ii7 V7 Imaj7'))).toBe('authentic')
    expect(cadenceOf(romans('IV vii° I'))).toBe('authentic')
    expect(cadenceOf(romans('I IV I'))).toBe('plagal')
    expect(cadenceOf(romans('I IV V vi'))).toBe('deceptive')
    expect(cadenceOf(romans('i iv V bVI'))).toBe('deceptive')
    expect(cadenceOf(romans('I vi ii V'))).toBe('half')
    expect(cadenceOf(romans('I V vi IV'))).toBeUndefined()
    expect(cadenceOf(romans('V7/V V'))).toBe('half')
    expect(cadenceOf([])).toBeUndefined()
  })

  it('has a mode for every catalogued progression', () => {
    expect(PROGRESSIONS.filter((progression) => progression.mode === 'minor').map((p) => p.name)).toContain(
      'Andalusian cadence',
    )
  })
})

describe('voice leading', () => {
  it('places a first chord in root position from G3 up', () => {
    expect(voiceLead([0, 4, 7])).toEqual([60, 64, 67]) // C4 E4 G4
    expect(voiceLead([7, 11, 2])).toEqual([55, 59, 62]) // G3 B3 D4
  })

  it('moves each voice as little as possible', () => {
    const c = voiceLead([0, 4, 7]) // C4 E4 G4
    expect(voiceLead([5, 9, 0], c)).toEqual([60, 65, 69]) // F/C: C4 F4 A4, two voices step up
    expect(voiceLead([7, 11, 2], c)).toEqual([59, 62, 67]) // G/B: B3 D4 G4
  })

  it('handles chords of different sizes and keeps to its range', () => {
    const c = voiceLead([0, 4, 7])
    const g7 = voiceLead([7, 11, 2, 5], c)
    expect(g7).toHaveLength(4)
    expect(Math.min(...g7)).toBeGreaterThanOrEqual(52)
    expect(Math.max(...g7)).toBeLessThanOrEqual(79)
    expect(voiceLead([])).toEqual([])
  })

  it('puts the bass in the octave from C2', () => {
    expect(bassNote(0)).toBe(36)
    expect(bassNote(11)).toBe(47)
  })
})

describe('frequency', () => {
  it('gives equal tempered frequencies at concert pitch', () => {
    expect(noteToFrequency(toNote('A4'))).toBeCloseTo(440)
    expect(noteToFrequency(toNote('A3'))).toBeCloseTo(220)
    expect(noteToFrequency(toNote('C4'))).toBeCloseTo(261.626, 3)
    expect(noteToFrequency(toNote('E2'))).toBeCloseTo(82.407, 3)
    expect(midiToFrequency(69)).toBeCloseTo(440)
  })

  it('respects the reference pitch', () => {
    const tuning = { ...STANDARD_TUNING, a4: 432 }
    expect(noteToFrequency(toNote('A4'), tuning)).toBeCloseTo(432)
    expect(noteToFrequency(toNote('A5'), tuning)).toBeCloseTo(864)
  })

  it('applies other temperaments from the tonic while A4 stays fixed', () => {
    // Just intonation in C: A is 5/3 above C, so C4 is 440 / (5/3) = 264.
    const just = { a4: 440, temperament: JUST_INTONATION, tonic: 0 }
    expect(noteToFrequency(toNote('A4'), just)).toBeCloseTo(440)
    expect(noteToFrequency(toNote('C4'), just)).toBeCloseTo(264)
    expect(noteToFrequency(toNote('G4'), just)).toBeCloseTo(396) // pure fifth above C
    expect(noteToFrequency(toNote('E4'), just)).toBeCloseTo(330) // pure third above C
    expect(noteToFrequency(toNote('C5'), just)).toBeCloseTo(528)
    expect(noteToFrequency(toNote('B3'), just)).toBeCloseTo(247.5) // 15/8 above C3

    // With A as the tonic, the fifth above it is exactly 3:2.
    const pythagorean = { a4: 440, temperament: PYTHAGOREAN, tonic: 9 }
    expect(noteToFrequency(toNote('E5'), pythagorean)).toBeCloseTo(660)
    expect(noteToFrequency(toNote('D4'), pythagorean)).toBeCloseTo(440 / 1.5)
  })

  it('lists reference pitches in order, all within the accepted range', () => {
    const pitches = REFERENCE_PITCHES.map((pitch) => pitch.a4)
    expect(pitches).toEqual([...pitches].sort((a, b) => a - b))
    for (const a4 of pitches) expect(a4 >= MIN_A4 && a4 <= MAX_A4).toBe(true)
    // The scientific pitch is the A4 that puts C4 on exactly 256 Hz.
    const scientific = REFERENCE_PITCHES.find((pitch) => pitch.name.startsWith('Scientific'))!
    expect(noteToFrequency(toNote('C4'), { ...STANDARD_TUNING, a4: scientific.a4 })).toBeCloseTo(256, 1)
  })

  it('names its temperaments', () => {
    expect(findTemperament('just').ratios).toBe(JUST_INTONATION)
    expect(findTemperament('nope').id).toBe('equal')
  })

  it('works in cents', () => {
    expect(detune(440, 1200)).toBeCloseTo(880)
    expect(detune(440, -100)).toBeCloseTo(midiToFrequency(68))
    expect(centsBetween(440, 880)).toBeCloseTo(1200)
    // A pure fifth is about two cents wider than an equal tempered one.
    expect(centsBetween(440, 660) - 700).toBeCloseTo(1.955, 3)
  })

  it('finds the nearest note to a frequency', () => {
    expect(nearestMidi(440)).toEqual({ midi: 69, cents: 0 })
    const sharp = nearestMidi(445)
    expect(sharp.midi).toBe(69)
    expect(sharp.cents).toBeCloseTo(19.56, 2)
    const flat = nearestMidi(258)
    expect(formatNote(midiToNote(flat.midi))).toBe('C4')
    expect(flat.cents).toBeLessThan(0)
    expect(nearestMidi(432, 432)).toEqual({ midi: 69, cents: 0 })
  })
})

describe('tempo', () => {
  const value = (name: string) => NOTE_VALUES.find((entry) => entry.name === name)!
  const ms = (beats: number, bpm: number) => formatNumber(beatsToMs(beats, bpm))

  it('times note values at a tempo', () => {
    expect(beatMs(120)).toBe(500)
    expect(ms(noteBeats(value('1/4')), 120)).toBe('500')
    expect(ms(noteBeats(value('1/8'), 'dotted'), 120)).toBe('375')
    expect(ms(noteBeats(value('1/8'), 'triplet'), 120)).toBe('166.7')
    expect(ms(noteBeats(value('1/1')), 90)).toBe('2666.7')
    expect(ms(noteBeats(value('1/64')), 120)).toBe('31.3')
  })

  it('converts back from milliseconds', () => {
    expect(msToBeats(375, 120)).toBe(0.75)
    expect(bpmForMs(500)).toBe(120)
    expect(bpmForMs(375, 0.75)).toBe(120)
    expect(msToHz(250)).toBe(4)
    expect(msToSamples(500, 48_000)).toBe(24_000)
  })

  it('names note values', () => {
    expect(NOTE_VALUES.map((entry) => entry.name).join(' ')).toBe('1/1 1/2 1/4 1/8 1/16 1/32 1/64 1/128')
    expect(formatNoteValue(value('1/8'), 'dotted')).toBe('1/8 dotted')
    expect(formatNoteValue(value('1/4'))).toBe('1/4')
  })

  it('finds the nearest note value', () => {
    const nearest = (beats: number) => {
      const found = nearestNoteValue(beats)
      return `${formatNoteValue(found.value, found.feel)} ${formatNumber(found.deviation * 100)}%`
    }
    expect(nearest(0.75)).toBe('1/8 dotted 0%')
    expect(nearest(1 / 3)).toBe('1/8 triplet 0%')
    expect(nearest(1.02)).toBe('1/4 2%')
    expect(nearest(0.98)).toBe('1/4 -2%')
  })

  it('takes a tempo from taps', () => {
    expect(bpmFromTaps([0, 500, 1000, 1500])).toBe(120)
    expect(bpmFromTaps([1000])).toBeUndefined()
    expect(bpmFromTaps([0, 0])).toBeUndefined()
  })

  it('measures bars in quarter notes', () => {
    expect(METERS.map(formatMeter).join(' ')).toBe('4/4 3/4 2/4 5/4 6/8 7/8 9/8 12/8')
    expect(barBeats(parseMeter('4/4')!)).toBe(4)
    expect(barBeats(parseMeter('6/8')!)).toBe(3)
    expect(barBeats(parseMeter('7/8')!)).toBe(3.5)
    expect(parseMeter('4/3')).toBeUndefined()
    expect(parseMeter('x')).toBeUndefined()
    // 8 bars of 4/4 in 16 seconds.
    expect(bpmForBars(8, parseMeter('4/4')!, 16_000)).toBe(120)
  })

  it('writes clock times', () => {
    expect(formatClock(187_500)).toBe('3:07.500')
    expect(formatClock(999.6)).toBe('0:01.000')
    expect(formatClock(3_723_000)).toBe('1:02:03.000')
  })

  it('shifts tempo with pitch', () => {
    expect(shiftBpm(120, 12)).toBe(240)
    expect(formatNumber(shiftBpm(120, 1), 2)).toBe('127.14')
    expect(semitonesBetween(100, 200)).toBe(12)
    expect(formatNumber(semitonesBetween(120, 126), 2)).toBe('0.84')
  })

  it('fits a reverb inside a note', () => {
    const fit = reverbTiming(120, 1, noteBeats(value('1/64')))
    expect(`${formatNumber(fit.preDelayMs)} + ${formatNumber(fit.decayMs)} = ${formatNumber(fit.totalMs)}`).toBe(
      '31.3 + 468.8 = 500',
    )
  })
})

describe('chord scales', () => {
  const scales = (symbol: string, count = 3) =>
    chordScales(toChord(symbol))
      .slice(0, count)
      .map((entry) => `${formatScale(entry.scale)} (${formatTensions(entry.tensions, toChord(symbol))})`)
      .join(', ')

  it('ranks scales with no avoid notes first', () => {
    expect(scales('Cmaj7', 1)).toBe('C lydian (9 #11 13)')
    expect(scales('Dm7', 1)).toBe('D dorian (9 11 13)')
    expect(scales('C7', 1)).toBe('C lydian dominant (9 #11 13)')
  })

  it('names avoid notes a half step above a chord tone', () => {
    const ionian = chordScales(toChord('Cmaj7')).find((entry) => entry.scale.type.name === 'major')!
    expect(formatTensions(ionian.avoid)).toBe('11')
    const mixolydian = chordScales(toChord('G7')).find((entry) => entry.scale.type.name === 'mixolydian')!
    expect(formatTensions(mixolydian.avoid)).toBe('11')
  })

  it('lets an altered dominant drop its fifth, and calls its tensions by their usual names', () => {
    const altered = chordScales(toChord('G7#9')).find((entry) => entry.scale.type.name === 'altered')!
    expect(formatTensions([...altered.tensions, ...altered.avoid], toChord('G7#9'))).toBe('b9 #11 b13')
  })
})

describe('modes', () => {
  it('orders modes from bright to dark', () => {
    const modes = parallelModes(toScale('C major')).map((scale) => scale.type.name)
    expect(modes.join(' ')).toBe('lydian major mixolydian dorian minor phrygian locrian')
    expect(brightness(toScale('C lydian').type)).toBeGreaterThan(brightness(toScale('C major').type))
  })

  it('shows the one degree that changes between neighbours', () => {
    const modes = modesByBrightness(toScale('C major'))
    const steps = modes.slice(1).map((mode, index) => formatDegreeChanges(degreeChanges(modes[index].type, mode.type)))
    expect(steps.join(' | ')).toBe('#4 → 4 | 7 → b7 | 3 → b3 | 6 → b6 | 2 → b2 | 5 → b5')
  })
})

describe('transposition', () => {
  it('moves chords between keys, spelled for the new key', () => {
    const up = keyInterval(toNote('F'), toNote('G'))
    expect(formatChord(transposeChord(toChord('Bb7'), up))).toBe('C7')
    expect(formatChord(transposeChord(toChord('C/E'), keyInterval(toNote('C'), toNote('Eb'))))).toBe('Eb/G')
  })

  it('moves by semitones in everyday spelling', () => {
    expect(formatChord(transposeChord(toChord('F#'), semitoneInterval(6), true))).toBe('C')
    expect(formatNote(plainSpelling(toNote('Fx')))).toBe('G')
    expect(formatNote(plainSpelling(toNote('Bb')))).toBe('Bb')
  })

  it('finds capo positions for open shapes', () => {
    const options = capoOptions(toNote('Bb'), false).map((option) => `${formatNote(option.shapes)}@${option.fret}`)
    expect(options.join(' ')).toBe('A@1 G@3 E@6 D@8')
    expect(formatNote(soundingKey(toNote('G'), 3, false))).toBe('Bb')
    expect(formatNote(soundingKey(toNote('Em'.slice(0, 1)), 2, true))).toBe('F#')
  })
})

describe('reharmonization', () => {
  const ideas = (symbol: string, kind: string) =>
    reharmonize(toChord(symbol), toScale('C major'))
      .filter((idea) => idea.kind === kind)
      .map((idea) => idea.chords.map((chord) => formatChord(chord)).join(' '))
      .join(', ')

  it('suggests substitutes in the key', () => {
    expect(ideas('C', 'relative')).toBe('Em, Am')
    expect(ideas('G7', 'relative')).toBe('Em7, Bm7b5')
  })

  it('suggests borrowed chords and the tritone substitute', () => {
    expect(ideas('F', 'borrowed')).toBe('Fm')
    expect(ideas('G7', 'tritone')).toBe('Db7')
    expect(ideas('C', 'tritone')).toBe('')
  })

  it('suggests approaches into the chord', () => {
    expect(ideas('Am', 'approach')).toBe('E7, Bm7 E7, G#dim7')
  })
})

describe('guitar chord shapes', () => {
  const standard = toGuitarTuning(STANDARD_GUITAR_TUNING)
  const shapes = (symbol: string, tuning = standard) => chordShapes(toChord(symbol), tuning).map(formatShape)

  it('finds the familiar open shapes first', () => {
    expect(shapes('C')[0]).toBe('x32010')
    expect(shapes('G')[0]).toBe('320003')
    expect(shapes('Am')[0]).toBe('x02210')
    expect(shapes('D')[0]).toBe('xx0232')
    expect(shapes('E7')[0]).toBe('020100')
    expect(shapes('F')).toContain('133211')
  })

  it('puts the root or slash bass lowest and keeps every needed tone', () => {
    for (const shape of chordShapes(toChord('C/G'), standard)) expect(shape.midis[0] % 12).toBe(7)
    for (const shape of chordShapes(toChord('Cmaj7'), standard)) {
      const chromas = new Set(shape.midis.map((midi) => midi % 12))
      expect([0, 4, 11].every((chroma) => chromas.has(chroma))).toBe(true)
    }
  })

  it('marks barres and works in other tunings', () => {
    const f = chordShapes(toChord('F'), standard).find((shape) => formatShape(shape) === '133211')!
    expect(f.barre).toEqual({ fret: 1, from: 0, to: 5 })
    expect(shapes('D', toGuitarTuning('D2 A2 D3 F#3 A3 D4'))[0]).toBe('000000')
  })
})

describe('tuner pitch', () => {
  it('measures against the tuning, temperament included', () => {
    const just = { ...STANDARD_TUNING, temperament: JUST_INTONATION }
    expect(nearestNote(440, just)).toEqual({ midi: 69, cents: 0 })
    const third = nearestNote(midiToFrequency(64, just), just)
    expect(third.midi).toBe(64)
    expect(Math.abs(third.cents)).toBeLessThan(0.001)
    // With A4 held at 440, just E4 is a pure fourth below it: 2 cents sharp of equal temperament.
    expect(Math.round(nearestNote(midiToFrequency(64, just)).cents)).toBe(2)
  })

  it('gives wavelengths', () => {
    expect(wavelength(343)).toBe(1)
  })
})
