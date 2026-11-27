/**
 * The progression builder: put chords in order, see what each one does in
 * the key, and hear them played in time.
 *
 * The progression is stored as roman numerals (in the settings), so it
 * belongs to no key in particular: choosing another scale moves every chord
 * with it. Chords come in three ways: a preset from the catalog, typed text
 * (numerals, chord symbols, or a mix, turned into numerals in the current
 * key), or the palette of the key's own, borrowed, and secondary dominant
 * chords. Each chord is a card showing its numeral, symbol, notes, harmonic
 * function, and any notes outside the key; the progression's closing cadence
 * is named underneath.
 *
 * Playback runs through the sequencer with smooth voice leading by default,
 * so each chord moves into the next by the shortest steps, and marks the
 * sounding chord on the instruments.
 */

import { useState } from 'react'
import { IconButton, Toggle } from '../../components/controls.tsx'
import { Select } from '../../components/dropdown.tsx'
import type { DropdownSection } from '../../components/dropdown.tsx'
import { NumberField } from '../../components/NumberField.tsx'
import { Empty, Panel, Section } from '../../components/Panel.tsx'
import { audition } from '../../input/audition.ts'
import { playSequence, sequenceState, stopSequence } from '../../input/sequencer.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import { settings } from '../../state/settings.ts'
import {
  PROGRESSIONS,
  cadenceOf,
  chordNotes,
  formatChord,
  formatNote,
  formatRoman,
  formatScale,
  harmonicFunction,
  parseMixedProgression,
  scaleNotes,
  toChroma,
} from '../../theory/index.ts'
import type { Cadence, HarmonicFunction, Scale } from '../../theory/index.ts'
import { harmonyScale, paletteChords, resolveChords, storedNumerals, voiceChords } from './model.ts'
import type { PaletteChord } from './model.ts'
import './progression.css'

/** Tempo limits, in beats per minute. */
const MIN_BPM = 30
const MAX_BPM = 240

/** How long each chord lasts, in beats. */
const LENGTHS = [
  { value: '1', label: '1 beat' },
  { value: '2', label: '2 beats' },
  { value: '4', label: '1 bar' },
  { value: '8', label: '2 bars' },
]

const FUNCTION_NAMES: Record<HarmonicFunction, string> = {
  tonic: 'Tonic',
  predominant: 'Predominant',
  dominant: 'Dominant',
}

const CADENCE_TEXT: Record<Cadence, string> = {
  authentic: 'Ends on an authentic cadence: dominant to tonic, the strongest close.',
  plagal: 'Ends on a plagal cadence: IV to I, the soft "amen" close.',
  deceptive: 'Ends on a deceptive cadence: the dominant goes to vi instead of home.',
  half: 'Ends on a half cadence: it pauses on V, asking to go on.',
}

/** The presets, grouped by the kind of key they are heard in, each showing its numerals. */
const PRESET_SECTIONS: readonly DropdownSection<string>[] = (['major', 'minor'] as const).map((mode) => ({
  label: mode === 'major' ? 'Major key' : 'Minor key',
  options: PROGRESSIONS.filter((progression) => progression.mode === mode).map((progression) => ({
    value: progression.numerals,
    label: progression.name,
    detail: progression.numerals,
  })),
}))

/** Stores the progression. */
function save(numerals: readonly string[]): void {
  settings.set({ progression: numerals.join(' ') })
}

/**
 * The steps for the sequencer, read from the stores at the moment they are
 * needed, so edits and key changes during playback take effect at once.
 */
function currentSteps() {
  const { progression, progressionSmooth } = settings.get()
  const chords = resolveChords(storedNumerals(progression), harmonyScale(session.get().scale).tonic).map(
    (entry) => entry.chord,
  )
  const voicings = voiceChords(chords, progressionSmooth)
  return chords.map((chord, index) => ({ chord, midis: voicings[index] }))
}

/** Starts playback from a chord. */
function play(from: number): void {
  playSequence(
    {
      steps: currentSteps,
      stepMs: () => (settings.get().progressionBeats * 60_000) / settings.get().progressionBpm,
      loop: () => settings.get().progressionLoop,
    },
    from,
  )
}

/** The text box: type numerals or chords, Enter to apply. */
function ProgressionInput({ numerals, scale }: { readonly numerals: readonly string[]; readonly scale: Scale }) {
  const [draft, setDraft] = useState<string | undefined>(undefined)
  const [problem, setProblem] = useState<string | undefined>(undefined)

  const apply = () => {
    if (draft === undefined) return
    const tokens = parseMixedProgression(draft, scale.tonic)
    const unknown = tokens.filter((token) => !token.roman).map((token) => token.text)
    if (unknown.length > 0) {
      setProblem(`Not a chord or numeral: ${unknown.join(', ')}`)
      return
    }
    save(tokens.map((token) => formatRoman(token.roman!)))
    setDraft(undefined)
    setProblem(undefined)
  }

  return (
    <div className="progression-input">
      <input
        className="text-input"
        type="text"
        aria-label="Progression: numerals or chord symbols"
        aria-invalid={problem !== undefined}
        placeholder="Type numerals or chords: ii7 V7 Imaj7, or Dm7 G7 Cmaj7"
        value={draft ?? numerals.join(' ')}
        onChange={(event) => {
          setDraft(event.target.value)
          setProblem(undefined)
        }}
        onBlur={apply}
        onKeyDown={(event) => {
          if (event.key === 'Enter') apply()
          if (event.key === 'Escape') {
            setDraft(undefined)
            setProblem(undefined)
          }
        }}
      />
      {problem && (
        <p className="progression-problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  )
}

/** A group of chords that can be added, as chips. */
function PaletteGroup({
  label,
  chords,
  onAdd,
}: {
  readonly label: string
  readonly chords: readonly PaletteChord[]
  readonly onAdd: (numeral: string) => void
}) {
  if (chords.length === 0) return null
  return (
    <div className="palette-group">
      <span className="palette-label">{label}</span>
      <ul className="chips">
        {chords.map((entry) => (
          <li key={entry.numeral}>
            <button
              type="button"
              className="chip palette-chip"
              aria-label={`Add ${entry.numeral}, ${entry.symbol}`}
              onClick={() => onAdd(entry.numeral)}
            >
              <span className="palette-numeral">{entry.numeral}</span>
              <span className="palette-symbol">{entry.symbol}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ProgressionPanel() {
  const stored = useStore(settings, (state) => state.progression)
  const bpm = useStore(settings, (state) => state.progressionBpm)
  const beats = useStore(settings, (state) => state.progressionBeats)
  const loop = useStore(settings, (state) => state.progressionLoop)
  const smooth = useStore(settings, (state) => state.progressionSmooth)
  const selectedScale = useStore(session, (state) => state.scale)
  const playing = useStore(sequenceState, (state) => state.playing)
  const playingStep = useStore(sequenceState, (state) => state.step)

  const [selected, setSelected] = useState<number | undefined>(undefined)
  const [paletteSize, setPaletteSize] = useState(3)

  const scale = harmonyScale(selectedScale)
  const numerals = storedNumerals(stored)
  const chords = resolveChords(numerals, scale.tonic)
  const voicings = voiceChords(
    chords.map((entry) => entry.chord),
    smooth,
  )
  const inScale = new Set(scaleNotes(scale).map(toChroma))
  const cadence = cadenceOf(chords.map((entry) => entry.roman))
  const palette = paletteChords(scale, paletteSize)
  // A selection past the end (after a removal or a new preset) means nothing is selected.
  const active = selected !== undefined && selected < chords.length ? selected : undefined

  const presetValue = PROGRESSIONS.some((preset) => preset.numerals === numerals.join(' ')) ? numerals.join(' ') : ''
  const presetItems: readonly DropdownSection<string>[] = presetValue
    ? PRESET_SECTIONS
    : [{ options: [{ value: '', label: numerals.length > 0 ? 'Custom' : 'Empty' }] }, ...PRESET_SECTIONS]

  /** Hears one chord, voiced as it sits in the progression, and marks it on the instruments. */
  const hear = (index: number) => {
    audition(voicings[index])
    session.set({ chord: chords[index].chord })
  }

  /** Adds a chord after the selected one (or at the end) and selects it. */
  const add = (numeral: string) => {
    const at = active === undefined ? numerals.length : active + 1
    save([...numerals.slice(0, at), numeral, ...numerals.slice(at)])
    setSelected(at)
  }

  /** Moves the selected chord one place earlier or later. */
  const move = (by: -1 | 1) => {
    if (active === undefined) return
    const to = active + by
    if (to < 0 || to >= numerals.length) return
    const next = [...numerals]
    ;[next[active], next[to]] = [next[to], next[active]]
    save(next)
    setSelected(to)
  }

  const remove = () => {
    if (active === undefined) return
    save(numerals.filter((_, index) => index !== active))
    setSelected(undefined)
  }

  const keyName =
    selectedScale === undefined
      ? `${formatScale(scale)} (no scale selected)`
      : scale === selectedScale
        ? formatScale(scale)
        : `${formatScale(scale)} (from ${formatScale(selectedScale)})`

  return (
    <Panel
      title="Progression"
      controls={
        <>
          <IconButton
            icon={playing ? 'stop' : 'play'}
            label={playing ? 'Stop' : active !== undefined ? 'Play from the selected chord' : 'Play'}
            disabled={!playing && chords.length === 0}
            onClick={() => (playing ? stopSequence() : play(active ?? 0))}
          />
          <IconButton
            icon="loop"
            label="Loop"
            pressed={loop}
            onClick={() => settings.set({ progressionLoop: !loop })}
          />
        </>
      }
    >
      <div className="progression-source">
        <Select
          label="Preset progression"
          value={presetValue}
          items={presetItems}
          onChange={(value) => {
            if (!value) return
            save(storedNumerals(value))
            setSelected(undefined)
          }}
        />
        <button
          type="button"
          className="button"
          disabled={numerals.length === 0}
          onClick={() => {
            stopSequence()
            save([])
            setSelected(undefined)
          }}
        >
          Clear
        </button>
      </div>
      <ProgressionInput key={stored} numerals={numerals} scale={scale} />

      <dl className="facts">
        <dt>Key</dt>
        <dd>{keyName}</dd>
        <dt>Tempo</dt>
        <dd className="progression-timing">
          <NumberField
            label="Tempo in beats per minute"
            description={`Tempo in BPM (${MIN_BPM} to ${MAX_BPM}). Arrow keys nudge it.`}
            value={bpm}
            min={MIN_BPM}
            max={MAX_BPM}
            step={1}
            fineStep={1}
            onChange={(value) => settings.set({ progressionBpm: value })}
          />
          <span className="number-unit">BPM</span>
          <Select
            label="Length of each chord"
            value={String(beats)}
            items={LENGTHS}
            onChange={(value) => settings.set({ progressionBeats: Number(value) })}
          />
          <Toggle
            pressed={smooth}
            onChange={(value) => settings.set({ progressionSmooth: value })}
            description="Voice each chord to move into the next by the smallest steps, instead of root position"
          >
            Smooth
          </Toggle>
        </dd>
      </dl>

      {chords.length === 0 ? (
        <Empty>No chords yet. Pick a preset, type some above, or add them from the palette below.</Empty>
      ) : (
        <>
          <ol className="progression-cards" aria-label="Chords">
            {chords.map((entry, index) => {
              const outside = chordNotes(entry.chord).filter((note) => !inScale.has(toChroma(note)))
              const role = harmonicFunction(entry.roman)
              const classes = ['progression-card']
              if (index === active) classes.push('is-selected')
              if (index === playingStep) classes.push('is-playing')
              return (
                <li key={index}>
                  <button
                    type="button"
                    className={classes.join(' ')}
                    aria-pressed={index === active}
                    aria-current={index === playingStep ? 'step' : undefined}
                    aria-label={`${index + 1}: ${entry.numeral}, ${formatChord(entry.chord)}, ${FUNCTION_NAMES[role]}`}
                    onClick={() => {
                      setSelected(index === active ? undefined : index)
                      hear(index)
                    }}
                  >
                    <span className="card-step">{index + 1}</span>
                    <span className="numeral">{entry.numeral}</span>
                    <span className="card-symbol">{formatChord(entry.chord)}</span>
                    <span className="card-notes">
                      {chordNotes(entry.chord)
                        .map((note) => formatNote(note))
                        .join(' ')}
                    </span>
                    <span className={`card-function ${role}`}>{FUNCTION_NAMES[role]}</span>
                    {outside.length > 0 && (
                      <span className="card-outside">outside: {outside.map((note) => formatNote(note)).join(' ')}</span>
                    )}
                  </button>
                </li>
              )
            })}
          </ol>

          {/* Always shown, disabled until a chord is selected, so the panel does not shift. */}
          <div className="progression-selection" aria-live="polite">
            <span className="panel-subline">
              {active === undefined ? 'No chord selected' : `Chord ${active + 1} of ${chords.length}`}
            </span>
            <IconButton
              icon="left"
              label="Move earlier"
              disabled={active === undefined || active === 0}
              onClick={() => move(-1)}
            />
            <IconButton
              icon="right"
              label="Move later"
              disabled={active === undefined || active === chords.length - 1}
              onClick={() => move(1)}
            />
            <IconButton icon="close" label="Remove" disabled={active === undefined} onClick={remove} />
          </div>

          {cadence && <p className="panel-subline">{CADENCE_TEXT[cadence]}</p>}
        </>
      )}

      <Section label={active === undefined ? 'Add chords' : `Add after chord ${active + 1}`}>
        <div className="chord-sizes" role="group" aria-label="Chord size">
          <Toggle pressed={paletteSize === 3} onChange={() => setPaletteSize(3)}>
            Triads
          </Toggle>
          <Toggle pressed={paletteSize === 4} onChange={() => setPaletteSize(4)}>
            Sevenths
          </Toggle>
        </div>
        <PaletteGroup label="In key" chords={palette.inKey} onAdd={add} />
        <PaletteGroup label="Borrowed" chords={palette.borrowed} onAdd={add} />
        <PaletteGroup label="Secondary dominants" chords={palette.secondary} onAdd={add} />
      </Section>
    </Panel>
  )
}
