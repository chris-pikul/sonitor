/**
 * User preferences for playing and hearing notes. Saved in `localStorage`, so
 * every field must be a plain JSON value.
 */

import { createStore, persist } from '../lib/store.ts'
import { STANDARD_GUITAR_TUNING } from '../theory/index.ts'

/** Value of `midiInput` that listens to every connected controller. */
export const ALL_MIDI_INPUTS = 'all'

/** Limits for the octave setting (scientific octave numbers). */
export const MIN_OCTAVE = 0
export const MAX_OCTAVE = 8

/** Which instruments the instrument panel shows. */
export type InstrumentView = 'piano' | 'guitar' | 'both'

/**
 * How strongly the instruments show the selected scale:
 * - `off`: not at all.
 * - `dim`: keys outside the scale are dimmed.
 * - `fill`: keys inside the scale are filled with colour and keys outside it
 *   drop back to the page background.
 */
export type ScaleDisplay = 'off' | 'dim' | 'fill'

/** A set of open tools saved under a name (see widgets/registry.ts for the built-in ones). */
export interface SavedWorkspace {
  readonly name: string
  /** Tool ids, in rack order. */
  readonly tools: readonly string[]
}

/** The tools open when nothing has been saved yet. */
export const DEFAULT_RACK: readonly string[] = ['scale', 'circle', 'progression', 'timing']

export interface Settings {
  /** Id of the selected instrument (see audio/instruments.ts). */
  readonly instrument: string
  /** The working tempo in beats per minute (quarter notes): progression playback and the timing calculator follow it. */
  readonly bpm: number
  /** Time signature the timing calculator measures bars in, as text: "4/4", "6/8". */
  readonly meter: string
  /** Frequency of A4 in Hz, the reference every note is tuned from. */
  readonly a4: number
  /** Id of the temperament every note is tuned to (see `TEMPERAMENTS` in theory/frequency.ts). */
  readonly temperament: string
  /** Master volume from 0 to 1. */
  readonly volume: number
  /**
   * Octave of the computer keyboard's first key (the A key plays C in this
   * octave). The on-screen keyboard centres on it when it cannot show the
   * whole range.
   */
  readonly octave: number
  /** Velocity from 0 to 1 for inputs that cannot sense it (pointer, computer keyboard). */
  readonly velocity: number
  /** The progression being built, as roman numerals separated by spaces, so it follows the key. */
  readonly progression: string
  /** How many beats each chord lasts in playback. */
  readonly progressionBeats: number
  /** Whether playback starts over at the end. */
  readonly progressionLoop: boolean
  /** Whether chords are voiced to move smoothly into each other, rather than all in root position. */
  readonly progressionSmooth: boolean
  /** Ids of the tools open in the rack, in order (see widgets/registry.ts). Unknown ids are ignored. */
  readonly rack: readonly string[]
  /** Ids of open tools folded down to their title bar. */
  readonly rackCollapsed: readonly string[]
  /** Workspaces the user saved, in the order they were saved. */
  readonly workspaces: readonly SavedWorkspace[]
  /** Metronome clicks per beat: 1, or 2 to 4 to subdivide. */
  readonly metronomeSubdivision: number
  /** Whether the metronome accents the first beat of each bar. */
  readonly metronomeAccent: boolean
  /** Whether the chord shapes tool shows shapes higher up the neck than the first position. */
  readonly shapesUpTheNeck: boolean
  /** Whether the chord reference is pulled out from its dock at the right of the work area. */
  readonly chordDockOpen: boolean
  /** Which instruments the instrument panel shows. */
  readonly instrumentView: InstrumentView
  /** Whether the instruments are folded away, leaving only the panel's option row. */
  readonly instrumentCollapsed: boolean
  /** Open string notes of the guitar, lowest first, as text (see theory/guitar.ts). */
  readonly guitarTuning: string
  /** Whether the computer keyboard plays notes. */
  readonly computerKeys: boolean
  /** Whether every key shows its note name (C keys always do). */
  readonly labels: boolean
  /** How the instruments show the selected scale. */
  readonly scaleDisplay: ScaleDisplay
  /** Whether in-scale keys show their scale degree (1, b3, #4) while a scale is selected. */
  readonly degrees: boolean
  /** Whether the instrument panel shows the frequency of the last note played. */
  readonly frequency: boolean
  /** Whether MIDI input is switched on. */
  readonly midi: boolean
  /** Id of the MIDI input to listen to, or `ALL_MIDI_INPUTS`. */
  readonly midiInput: string
}

export const settings = createStore<Settings>({
  instrument: 'piano',
  bpm: 120,
  meter: '4/4',
  a4: 440,
  temperament: 'equal',
  volume: 0.8,
  octave: 3,
  velocity: 0.8,
  progression: 'I V vi IV',
  progressionBeats: 4,
  progressionLoop: true,
  progressionSmooth: true,
  rack: DEFAULT_RACK,
  rackCollapsed: [],
  workspaces: [],
  metronomeSubdivision: 1,
  metronomeAccent: true,
  shapesUpTheNeck: true,
  chordDockOpen: true,
  instrumentView: 'piano',
  instrumentCollapsed: false,
  guitarTuning: STANDARD_GUITAR_TUNING,
  computerKeys: true,
  labels: false,
  scaleDisplay: 'dim',
  degrees: false,
  frequency: false,
  midi: false,
  midiInput: ALL_MIDI_INPUTS,
})

const STORAGE_KEY = 'sonitor.settings'

/*
 * Saved settings from before the tempo moved to the header kept it as
 * `progressionBpm`; carry it over to `bpm` once, before loading.
 */
try {
  const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
  if (saved && typeof saved === 'object' && 'progressionBpm' in saved && !('bpm' in saved)) {
    const { progressionBpm, ...rest } = saved as Record<string, unknown>
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...rest, bpm: progressionBpm }))
  }
} catch {
  // No usable storage: nothing to carry over.
}

persist(settings, STORAGE_KEY)
