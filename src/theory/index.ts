/**
 * The music theory library. Pure TypeScript: no React, no DOM, no audio.
 * Import from here rather than from the individual files.
 *
 * Layers, each built only on the ones above it:
 *
 *   note         spelled notes, MIDI numbers, pitch class masks
 *   interval     spelled intervals and transposition
 *   scale        scale types, modes, and the key finder
 *   chord        chord dictionary, symbols, and identification
 *   key          key signatures, circle of fifths, chords in a key
 *   roman        roman numeral chords
 *   progression  progression catalog and input parsing
 *   frequency    tunings, temperaments, and Hz
 *   guitar       guitar string tunings and fret positions
 *   voicing      voice leading between chords
 *   tempo        BPM, note lengths in milliseconds, and other timing
 *   chordscale   scales that fit a chord, and mode brightness
 *   transposition  moving to another key, and capo positions
 *   reharm       substitutes and approach chords for a chord in a key
 *   fingering    guitar chord shapes in any tuning
 *
 * Naming used throughout:
 *   parseX(text)   lenient: returns undefined for text that is not an X
 *   toX(text)      strict: throws; for literals in code and tests
 *   formatX(x)     back to text
 *   findX(...)     lookup that may come back empty
 */

export * from './note.ts'
export * from './interval.ts'
export * from './scale.ts'
export * from './chord.ts'
export * from './key.ts'
export * from './roman.ts'
export * from './progression.ts'
export * from './frequency.ts'
export * from './guitar.ts'
export * from './voicing.ts'
export * from './tempo.ts'
export * from './chordscale.ts'
export * from './transposition.ts'
export * from './reharm.ts'
export * from './fingering.ts'
