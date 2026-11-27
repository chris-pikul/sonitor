/**
 * Scales and modes.
 *
 * A scale type is a named list of intervals above a tonic. Modes are not
 * written out by hand: each family lists one parent scale and the names of its
 * rotations, and the rotations are computed. That keeps the table short and
 * makes it impossible for a mode to disagree with its parent.
 */

import { formatInterval, simplifyInterval, subtractIntervals, toIntervals, transpose } from './interval.ts'
import type { Interval } from './interval.ts'
import {
  OCTAVE,
  chromaMask,
  chromaToNote,
  formatNote,
  maskContains,
  midiToNote,
  parseNote,
  pitchClass,
  rotateMask,
  spellMidi,
  toChroma,
} from './note.ts'
import type { AccidentalStyle, Note } from './note.ts'
import { mod, strict } from './util.ts'

export interface ScaleType {
  readonly name: string
  /** The family it is listed under, such as "Melodic minor modes". */
  readonly family: string
  /** Other names accepted by `findScaleType`. */
  readonly aliases: readonly string[]
  /** Intervals above the tonic, ascending, starting with P1. */
  readonly intervals: readonly Interval[]
}

/** A scale type anchored on a tonic, for example D dorian. */
export interface Scale {
  readonly tonic: Note
  readonly type: ScaleType
}

// ---------------------------------------------------------------------------
// The scale table
// ---------------------------------------------------------------------------

/**
 * Each row is a family name, a parent scale, and the names of its modes in
 * order: the first name is the parent itself, the second is the mode starting
 * on its second note, and so on. A row with fewer names than notes only
 * defines those rotations, so a scale with no commonly named modes lists a
 * single name. Rows with the same family are listed together.
 */
const FAMILIES: readonly (readonly [family: string, intervals: string, modes: readonly string[]])[] = [
  [
    'Diatonic modes',
    'P1 M2 M3 P4 P5 M6 M7',
    ['major', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'minor', 'locrian'],
  ],
  [
    'Melodic minor modes', // the ascending form
    'P1 M2 m3 P4 P5 M6 M7',
    ['melodic minor', 'dorian b2', 'lydian augmented', 'lydian dominant', 'mixolydian b6', 'locrian #2', 'altered'],
  ],
  [
    'Harmonic minor modes',
    'P1 M2 m3 P4 P5 m6 M7',
    ['harmonic minor', 'locrian #6', 'ionian #5', 'dorian #4', 'phrygian dominant', 'lydian #2', 'ultralocrian'],
  ],
  [
    'Harmonic major modes',
    'P1 M2 M3 P4 P5 m6 M7',
    ['harmonic major', 'dorian b5', 'phrygian b4', 'lydian b3', 'mixolydian b2', 'lydian augmented #2', 'locrian bb7'],
  ],
  ['Pentatonic', 'P1 M2 M3 P5 M6', ['major pentatonic', 'egyptian', 'man gong', 'ritusen', 'minor pentatonic']],
  ['Blues', 'P1 m3 P4 d5 P5 m7', ['blues']],
  ['Blues', 'P1 M2 m3 M3 P5 M6', ['major blues']],
  ['Symmetric', 'P1 M2 M3 A4 A5 m7', ['whole tone']],
  ['Symmetric', 'P1 M2 m3 P4 d5 m6 d7 M7', ['diminished']], // whole step first
  ['Symmetric', 'P1 m2 A2 M3 A4 P5 M6 m7', ['dominant diminished']], // half step first
  ['Symmetric', 'P1 m3 M3 P5 A5 M7', ['augmented']],
]

/** Extra names by scale name. */
const ALIASES: Record<string, readonly string[]> = {
  major: ['ionian'],
  minor: ['aeolian', 'natural minor'],
  altered: ['super locrian'],
  'lydian dominant': ['acoustic', 'overtone'],
  'mixolydian b6': ['aeolian dominant'],
  'phrygian dominant': ['spanish'],
  'ionian #5': ['ionian augmented'],
  'dorian #4': ['ukrainian dorian'],
  'locrian #2': ['aeolian b5'],
  egyptian: ['suspended pentatonic'],
  diminished: ['whole-half diminished'],
  'dominant diminished': ['half-whole diminished'],
}

/**
 * Restarts a scale from another degree. Each interval is re-measured from the
 * new tonic and folded back into one octave, so the spelling stays correct.
 */
function rotate(intervals: readonly Interval[], degree: number): Interval[] {
  return intervals.map((_, index) => {
    const interval = intervals[(degree + index) % intervals.length]
    return simplifyInterval(subtractIntervals(interval, intervals[degree]))
  })
}

/** Every known scale type, in table order. */
export const SCALE_TYPES: readonly ScaleType[] = FAMILIES.flatMap(([family, text, modes]) => {
  const parent = toIntervals(text)
  return modes.map((name, degree) => ({
    name,
    family,
    aliases: ALIASES[name] ?? [],
    intervals: rotate(parent, degree),
  }))
})

/** Scale types by lower case name and alias. */
const BY_NAME = new Map(
  SCALE_TYPES.flatMap((type) => [type.name, ...type.aliases].map((name) => [name, type] as const)),
)

/** A key that identifies a scale type by its exact (spelled) intervals. */
function intervalKey(intervals: readonly Interval[]): string {
  return intervals.map(formatInterval).join(' ')
}

/** Scale types by exact intervals, used to name the rotations of a scale. */
const BY_INTERVALS = new Map(SCALE_TYPES.map((type) => [intervalKey(type.intervals), type]))

/** Looks up a scale type by name or alias, ignoring case. */
export function findScaleType(name: string): ScaleType | undefined {
  return BY_NAME.get(name.trim().toLowerCase())
}

/** Strict `findScaleType`: throws on an unknown name. */
export const toScaleType = strict(findScaleType, 'scale type')

/** The two scale types that count as a "key" in the everyday sense. */
export const MAJOR = toScaleType('major')
export const MINOR = toScaleType('minor')

// ---------------------------------------------------------------------------
// Scales
// ---------------------------------------------------------------------------

/**
 * Reads a scale such as `"D dorian"` or `"F# phrygian dominant"`.
 * A tonic on its own (`"Bb"`) means major.
 */
export function parseScale(text: string): Scale | undefined {
  const [tonicText, ...rest] = text.trim().split(/\s+/)
  const tonic = parseNote(tonicText)
  const type = rest.length === 0 ? MAJOR : findScaleType(rest.join(' '))
  return tonic && type ? { tonic, type } : undefined
}

/** Strict `parseScale`: throws instead of returning `undefined`. */
export const toScale = strict(parseScale, 'scale')

/** Writes a scale name: `"D dorian"`. Any octave on the tonic is left out. */
export function formatScale(scale: Scale, style: AccidentalStyle = 'ascii'): string {
  return `${formatNote(pitchClass(scale.tonic), style)} ${scale.type.name}`
}

/** The notes of a scale, ascending from the tonic, correctly spelled. */
export function scaleNotes(scale: Scale): Note[] {
  return scale.type.intervals.map((interval) => transpose(scale.tonic, interval))
}

/**
 * The scales that share this scale's notes, one starting on each degree
 * (the first is the scale itself). For C major that is C major, D dorian,
 * E phrygian, and so on; the relative minor is the entry whose type is `MINOR`.
 * Degrees whose rotation has no name in the table are left out.
 */
export function scaleModes(scale: Scale): Scale[] {
  return scaleNotes(scale).flatMap((tonic, degree) => {
    const type = BY_INTERVALS.get(intervalKey(rotate(scale.type.intervals, degree)))
    return type ? [{ tonic, type }] : []
  })
}

/**
 * How each of the twelve semitones above a tonic is usually spelled when it
 * is not a scale note: flat degrees, except the raised fourth. These are the
 * names chromatic chords go by (bII, bIII, #IV, bVI, bVII).
 */
const CHROMATIC_DEGREES = toIntervals('P1 m2 M2 m3 M3 P4 A4 P5 m6 M6 m7 M7')

/**
 * Names a MIDI number in the context of a scale.
 *
 * A note in the scale is spelled the way the scale spells it: MIDI 70 is Bb4
 * in F major and A#4 in B major. A note outside the scale is spelled by its
 * distance from the tonic (see `CHROMATIC_DEGREES`), so in C major the black
 * keys are Db, Eb, F#, Ab, Bb and an E flat chord is named Eb, not D#. With no
 * scale, notes get the default sharp name.
 */
export function spellInScale(midi: number, scale?: Scale): Note {
  if (!scale) return midiToNote(midi)
  const chroma = mod(midi, OCTAVE)
  const inScale = scaleNotes(scale).find((note) => toChroma(note) === chroma)
  const chromatic = () => transpose(scale.tonic, CHROMATIC_DEGREES[mod(chroma - toChroma(scale.tonic), OCTAVE)])
  return spellMidi(midi, inScale ?? chromatic())
}

/** Pitch content of a scale type relative to its tonic. */
function typeMask(type: ScaleType): number {
  return chromaMask(type.intervals.map((interval) => interval.semitones))
}

/** Total number of sharps and flats needed to write a scale. */
function accidentalCount(scale: Scale): number {
  return scaleNotes(scale).reduce((count, note) => count + Math.abs(note.alter), 0)
}

/**
 * Builds a scale from a tonic given only as a chroma, choosing the sharp or
 * flat name for the tonic by whichever needs fewer accidentals overall
 * (so chroma 1 major is Db with five flats, not C# with seven sharps).
 */
export function spellScale(chroma: number, type: ScaleType): Scale {
  const sharp = { tonic: chromaToNote(chroma, 'sharp'), type }
  const flat = { tonic: chromaToNote(chroma, 'flat'), type }
  return accidentalCount(flat) < accidentalCount(sharp) ? flat : sharp
}

/**
 * Finds every scale that contains all of the given notes. This is the key
 * finder: pass the notes played so far and `[MAJOR, MINOR]` to list the keys
 * they fit, or leave `types` out to search every scale in the table.
 * Only pitch matters here, not how the input notes are spelled.
 */
export function findScales(notes: readonly Note[], types: readonly ScaleType[] = SCALE_TYPES): Scale[] {
  const wanted = chromaMask(notes.map(toChroma))
  const found: Scale[] = []
  for (let tonic = 0; tonic < OCTAVE; tonic++) {
    for (const type of types) {
      // Move the scale shape up to this tonic, then test for containment.
      if (maskContains(rotateMask(typeMask(type), tonic), wanted)) found.push(spellScale(tonic, type))
    }
  }
  return found
}

/**
 * The gaps between neighbouring notes of a scale type, in semitones, ending
 * with the gap from the last note back up to the octave. The major scale is
 * 2 2 1 2 2 2 1, written W W H W W W H.
 */
export function scaleSteps(type: ScaleType): number[] {
  const semitones = type.intervals.map((interval) => interval.semitones)
  return semitones.map((value, index) => (semitones[index + 1] ?? OCTAVE) - value)
}
