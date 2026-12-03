/**
 * The tool registry: every tool that can be opened in the rack, and the
 * built-in workspaces. The launcher, the command palette, the rack and the
 * workspace menu all read this one list, so adding a tool means writing its
 * panel component and adding one row to `TOOLS` (and to any workspace it
 * belongs in).
 *
 * A tool's component renders a `Panel` (components/Panel.tsx). Inside the
 * rack the panel picks up the module controls (drag, collapse, move, close)
 * by itself, so tool components know nothing about the rack.
 *
 * The chord reference and the instrument panel are not tools: they are
 * always present, docked at the right and along the bottom.
 */

import type { ComponentType } from 'react'
import type { IconName } from '../components/icons.ts'
import { ChordScalePanel } from './chordscale/ChordScalePanel.tsx'
import { CircleOfFifths } from './circle/CircleOfFifths.tsx'
import { FrequencyPanel } from './frequency/FrequencyPanel.tsx'
import { MetronomePanel } from './metronome/MetronomePanel.tsx'
import { ModesPanel } from './modes/ModesPanel.tsx'
import { ProgressionPanel } from './progression/ProgressionPanel.tsx'
import { ReharmPanel } from './reharm/ReharmPanel.tsx'
import { ScalePanel } from './scale/ScalePanel.tsx'
import { ShapesPanel } from './shapes/ShapesPanel.tsx'
import { TimingPanel } from './timing/TimingPanel.tsx'
import { TransposePanel } from './transpose/TransposePanel.tsx'
import { TunerPanel } from './tuner/TunerPanel.tsx'

/** The launcher's groups, in the order it shows them. Empty groups are hidden. */
export const CATEGORIES = [
  { id: 'theory', label: 'Theory' },
  { id: 'harmony', label: 'Harmony' },
  { id: 'instruments', label: 'Instruments' },
  { id: 'time', label: 'Time' },
  { id: 'sound', label: 'Sound' },
] as const

export type ToolCategory = (typeof CATEGORIES)[number]['id']

export interface Tool {
  /** Saved in settings and workspaces; never change one once released. */
  readonly id: string
  /** The panel's title. */
  readonly title: string
  readonly icon: IconName
  readonly category: ToolCategory
  /** One line on what it does, for the launcher and the palette. */
  readonly description: string
  /** Extra words the command palette matches, beyond the title and description. */
  readonly keywords?: readonly string[]
  readonly component: ComponentType
}

export const TOOLS: readonly Tool[] = [
  {
    id: 'scale',
    title: 'Scale',
    icon: 'toolScale',
    category: 'theory',
    description: 'Notes, degrees, modes and chords of the working scale.',
    keywords: ['mode', 'key', 'degrees', 'diatonic'],
    component: ScalePanel,
  },
  {
    id: 'circle',
    title: 'Circle of fifths',
    icon: 'toolCircle',
    category: 'theory',
    description: 'Keys, key signatures and related chords around the circle.',
    keywords: ['fifths', 'key signature', 'relative'],
    component: CircleOfFifths,
  },
  {
    id: 'modes',
    title: 'Modes',
    icon: 'toolModes',
    category: 'theory',
    description: 'The modes of the scale from bright to dark, and the degree that changes between them.',
    keywords: ['lydian', 'dorian', 'mixolydian', 'phrygian', 'locrian', 'brightness', 'parallel'],
    component: ModesPanel,
  },
  {
    id: 'chordscale',
    title: 'Chord-scale',
    icon: 'toolChordScale',
    category: 'theory',
    description: 'Scales that fit over a chord, with tensions and avoid notes.',
    keywords: ['improvise', 'solo', 'tensions', 'avoid', 'jazz', 'scales'],
    component: ChordScalePanel,
  },
  {
    id: 'progression',
    title: 'Progression',
    icon: 'toolProgression',
    category: 'harmony',
    description: 'Build a chord progression in the key and hear it played.',
    keywords: ['chords', 'numerals', 'cadence', 'sequencer'],
    component: ProgressionPanel,
  },
  {
    id: 'reharm',
    title: 'Reharmonize',
    icon: 'toolReharm',
    category: 'harmony',
    description: 'Substitutes, borrowed chords and approaches for a chord of the progression.',
    keywords: ['substitution', 'tritone', 'secondary', 'dominant', 'borrowed', 'reharmonization'],
    component: ReharmPanel,
  },
  {
    id: 'transpose',
    title: 'Transpose',
    icon: 'toolTranspose',
    category: 'harmony',
    description: 'Move chords to another key, and find where to put a capo.',
    keywords: ['key change', 'capo', 'semitones', 'shift'],
    component: TransposePanel,
  },
  {
    id: 'shapes',
    title: 'Chord shapes',
    icon: 'toolGuitarShapes',
    category: 'instruments',
    description: 'Guitar fingerings for any chord, in any tuning.',
    keywords: ['guitar', 'fingering', 'chord box', 'diagram', 'voicing', 'fret'],
    component: ShapesPanel,
  },
  {
    id: 'tuner',
    title: 'Tuner',
    icon: 'toolTuner',
    category: 'instruments',
    description: 'Tune an instrument by microphone, in any temperament.',
    keywords: ['microphone', 'pitch', 'cents', 'tune'],
    component: TunerPanel,
  },
  {
    id: 'timing',
    title: 'Timing',
    icon: 'toolTiming',
    category: 'time',
    description: 'Delay, reverb and LFO times from the tempo, and other timing maths.',
    keywords: ['tempo', 'bpm', 'delay', 'reverb', 'milliseconds', 'lfo', 'calculator'],
    component: TimingPanel,
  },
  {
    id: 'metronome',
    title: 'Metronome',
    icon: 'toolMetronome',
    category: 'time',
    description: 'A click at the tempo, with accents and subdivisions.',
    keywords: ['click', 'beat', 'tempo', 'count'],
    component: MetronomePanel,
  },
  {
    id: 'frequency',
    title: 'Frequency',
    icon: 'toolFrequency',
    category: 'sound',
    description: 'Notes to hertz and back in the current tuning, with wavelengths.',
    keywords: ['hz', 'hertz', 'pitch', 'wavelength', 'period', 'acoustics'],
    component: FrequencyPanel,
  },
]

const BY_ID = new Map(TOOLS.map((tool) => [tool.id, tool]))

/** Ids of every tool, for checking saved lists. */
export const TOOL_IDS: ReadonlySet<string> = new Set(BY_ID.keys())

export function findTool(id: string): Tool | undefined {
  return BY_ID.get(id)
}

export interface Workspace {
  readonly id: string
  readonly name: string
  /** Tool ids, in rack order. */
  readonly tools: readonly string[]
}

/** Built-in workspaces. Saved ones are in the `workspaces` setting. */
export const WORKSPACES: readonly Workspace[] = [
  { id: 'everything', name: 'Everything', tools: TOOLS.map((tool) => tool.id) },
  { id: 'writing', name: 'Writing', tools: ['progression', 'reharm', 'circle', 'scale', 'transpose'] },
  { id: 'theory', name: 'Theory', tools: ['scale', 'modes', 'chordscale', 'circle'] },
  { id: 'guitar', name: 'Guitar', tools: ['shapes', 'tuner', 'transpose', 'chordscale'] },
  { id: 'studio', name: 'Studio', tools: ['timing', 'metronome', 'frequency', 'tuner'] },
]
