/**
 * The timing calculator: everything a tempo turns into, for setting delays,
 * reverbs and modulation by ear-free arithmetic.
 *
 * It follows the app's tempo (set in the header) and shows:
 * - the beat and bar at that tempo, in the chosen time signature;
 * - a table of note values, straight, dotted and triplet, in milliseconds or
 *   as rates in hertz (for LFOs, tremolo and auto-pan); click a value to copy
 *   it;
 * - reverb pre-delay and decay times that fill a note exactly;
 * - a converter between milliseconds and beats that names the nearest note
 *   value and counts samples;
 * - how long a number of bars lasts, and the tempo that fits them into a
 *   given time (for cues and loops);
 * - how far the tempo moves when a recording is sped up by semitones, and
 *   back.
 *
 * All the arithmetic is in theory/tempo.ts.
 */

import { useState } from 'react'
import { Switch } from '../../components/controls.tsx'
import { Select } from '../../components/dropdown.tsx'
import { NumberField } from '../../components/NumberField.tsx'
import { Panel, Section } from '../../components/Panel.tsx'
import { useStore } from '../../lib/store.ts'
import { settings } from '../../state/settings.ts'
import {
  FEELS,
  MAX_BPM,
  METERS,
  MIN_BPM,
  NOTE_VALUES,
  barBeats,
  beatMs,
  beatsToMs,
  bpmForBars,
  bpmForMs,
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
} from '../../theory/index.ts'
import type { Feel, Meter, NoteValue } from '../../theory/index.ts'
import './timing.css'

type Unit = 'ms' | 'hz'

const UNITS = [
  { value: 'ms' as const, label: 'Milliseconds' },
  { value: 'hz' as const, label: 'Hertz' },
]

const FEEL_NAMES: Record<Feel, string> = { straight: 'Straight', dotted: 'Dotted', triplet: 'Triplet' }

const METER_ITEMS = METERS.map((meter) => ({ value: formatMeter(meter), label: formatMeter(meter) }))

/** The note value table stops at 1/64; shorter notes are below any delay's useful range. */
const TABLE_VALUES = NOTE_VALUES.filter((value) => value.beats >= 4 / 64)

const byName = (name: string): NoteValue => NOTE_VALUES.find((value) => value.name === name)!

/** Pre-delay choices for the reverb table. */
const PRE_DELAYS = ['1/128', '1/64', '1/32', '1/16'].map((name) => ({ value: name, label: `${name} note` }))

/** Reverb sizes: the note each reverb fills, from a tight room to a long hall. */
const REVERB_SIZES: readonly { readonly label: string; readonly beats: number }[] = [
  { label: '1/4 note', beats: 1 },
  { label: '1/2 note', beats: 2 },
  { label: 'Whole note', beats: 4 },
  { label: '2 whole notes', beats: 8 },
]

/** Sample rates listed in the converter. */
const SAMPLE_RATES = [44_100, 48_000, 96_000]

const ms = (value: number) => `${formatNumber(value)} ms`
const hz = (value: number) => `${formatNumber(value, 2)} Hz`
const signed = (value: number, decimals = 1) => `${value > 0 ? '+' : ''}${formatNumber(value, decimals)}`

/** Copies text, ignoring failure (no clipboard access, or not a secure page). */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** A button that sets the app's tempo, kept within its limits. */
function SetTempo({ bpm, label = 'Set tempo' }: { readonly bpm: number; readonly label?: string }) {
  const value = Math.round(bpm * 10) / 10
  const usable = Number.isFinite(value) && value >= MIN_BPM && value <= MAX_BPM
  return (
    <button
      type="button"
      className="button"
      disabled={!usable}
      aria-label={usable ? `${label}: ${value} BPM` : `${label}: out of range`}
      onClick={() => settings.set({ bpm: value })}
    >
      {label}
    </button>
  )
}

/** The note value table, with a copy button in every cell. */
function NoteTable({ bpm, unit }: { readonly bpm: number; readonly unit: Unit }) {
  const [copied, setCopied] = useState<string | undefined>(undefined)

  return (
    <>
      <table className="timing-table">
        <thead>
          <tr>
            <th scope="col">Note</th>
            {FEELS.map((feel) => (
              <th scope="col" key={feel}>
                {FEEL_NAMES[feel]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TABLE_VALUES.map((value) => (
            <tr key={value.name}>
              <th scope="row">{value.name}</th>
              {FEELS.map((feel) => {
                const length = beatsToMs(noteBeats(value, feel), bpm)
                const number = unit === 'ms' ? formatNumber(length) : formatNumber(msToHz(length), 2)
                const text = unit === 'ms' ? ms(length) : hz(msToHz(length))
                const name = formatNoteValue(value, feel)
                return (
                  <td key={feel}>
                    <button
                      type="button"
                      className="timing-cell"
                      aria-label={`${name}: ${text}. Copy`}
                      onClick={async () => setCopied((await copy(number)) ? `Copied ${text} (${name})` : text)}
                    >
                      {number}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="panel-subline" aria-live="polite">
        {copied ?? `Values in ${unit === 'ms' ? 'milliseconds' : 'hertz'}. Click one to copy it.`}
      </p>
    </>
  )
}

export function TimingPanel() {
  const bpm = useStore(settings, (state) => state.bpm)
  const meterText = useStore(settings, (state) => state.meter)
  const meter: Meter = parseMeter(meterText) ?? METERS[0]

  const [unit, setUnit] = useState<Unit>('ms')
  const [preDelay, setPreDelay] = useState('1/64')
  const [convertMs, setConvertMs] = useState(375)
  const [bars, setBars] = useState(8)
  const [fitSeconds, setFitSeconds] = useState(30)
  const [semitones, setSemitones] = useState(1)
  const [targetBpm, setTargetBpm] = useState<number | undefined>(undefined)

  const beat = beatMs(bpm)
  const bar = beatsToMs(barBeats(meter), bpm)
  const convertBeats = msToBeats(convertMs, bpm)
  const nearest = nearestNoteValue(convertBeats)
  const preDelayBeats = noteBeats(byName(preDelay))
  const lengthMs = beatsToMs(bars * barBeats(meter), bpm)
  const fitBpm = bpmForBars(bars, meter, fitSeconds * 1000)
  const target = targetBpm ?? bpm
  const meterName = formatMeter(meter)

  return (
    <Panel
      title="Timing"
      controls={
        <Select
          label="Time signature"
          value={meterName}
          items={METER_ITEMS}
          onChange={(value) => settings.set({ meter: value })}
        />
      }
    >
      <dl className="facts">
        <dt>Tempo</dt>
        <dd>
          {formatNumber(bpm)} BPM <span className="timing-quiet">(set in the header)</span>
        </dd>
        <dt>Beat</dt>
        <dd>
          {ms(beat)} <span className="timing-quiet">{hz(msToHz(beat))}</span>
        </dd>
        <dt>Bar</dt>
        <dd>
          {ms(bar)} <span className="timing-quiet">in {meterName}</span>
        </dd>
      </dl>

      <Section label="Delay and modulation">
        <div className="timing-row">
          <span className="panel-subline">Delay times, or LFO and tremolo rates</span>
          <Switch label="Show values in" value={unit} options={UNITS} onChange={setUnit} />
          <span className="number-unit">{unit === 'ms' ? 'ms' : 'Hz'}</span>
        </div>
        <NoteTable bpm={bpm} unit={unit} />
      </Section>

      <Section label="Reverb">
        <div className="timing-row">
          <span className="panel-subline">Pre-delay</span>
          <Select label="Reverb pre-delay" value={preDelay} items={PRE_DELAYS} onChange={setPreDelay} />
          <span className="timing-value">{ms(beatsToMs(preDelayBeats, bpm))}</span>
        </div>
        <table className="timing-table">
          <thead>
            <tr>
              <th scope="col">Tail fills</th>
              <th scope="col">Decay</th>
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {REVERB_SIZES.map((size) => {
              const fit = reverbTiming(bpm, size.beats, preDelayBeats)
              return (
                <tr key={size.label}>
                  <th scope="row">{size.label}</th>
                  <td>{ms(fit.decayMs)}</td>
                  <td>{ms(fit.totalMs)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="panel-subline">Set the decay so the tail dies away just as the next note of that length lands.</p>
      </Section>

      <Section label="Convert">
        <dl className="facts">
          <dt>Time</dt>
          <dd className="timing-row">
            <NumberField
              label="Time in milliseconds"
              value={convertMs}
              min={0.1}
              max={600_000}
              step={1}
              fineStep={0.1}
              decimals={1}
              onChange={setConvertMs}
            />
            <span className="number-unit">ms</span>
          </dd>
          <dt>Beats</dt>
          <dd className="timing-row">
            <NumberField
              label="Length in beats"
              description="Length in beats (quarter notes) at the current tempo"
              value={Math.round(convertBeats * 1000) / 1000}
              min={0.001}
              max={1000}
              step={0.25}
              fineStep={0.01}
              decimals={3}
              onChange={(beats) => setConvertMs(beatsToMs(beats, bpm))}
            />
            <span className="number-unit">beats</span>
          </dd>
          <dt>Nearest</dt>
          <dd>
            {formatNoteValue(nearest.value, nearest.feel)}{' '}
            <span className="timing-quiet">
              {Math.abs(nearest.deviation) < 0.0005
                ? 'exactly'
                : `${signed(nearest.deviation * 100)}% (${ms(beatsToMs(nearest.beats, bpm))})`}
            </span>
          </dd>
          <dt>Rate</dt>
          <dd>{hz(msToHz(convertMs))}</dd>
          <dt>Samples</dt>
          <dd className="timing-list">
            {SAMPLE_RATES.map((rate) => (
              <span key={rate}>
                {Math.round(msToSamples(convertMs, rate))}{' '}
                <span className="timing-quiet">at {formatNumber(rate / 1000)} kHz</span>
              </span>
            ))}
          </dd>
          <dt>As a beat</dt>
          <dd className="timing-row">
            <span>{formatNumber(bpmForMs(convertMs))} BPM</span>
            <SetTempo bpm={bpmForMs(convertMs)} />
          </dd>
        </dl>
      </Section>

      <Section label="Length">
        <dl className="facts">
          <dt>Bars</dt>
          <dd className="timing-row">
            <NumberField
              label={`Number of bars of ${meterName}`}
              value={bars}
              min={1}
              max={999}
              step={1}
              onChange={setBars}
            />
            <span className="number-unit">of {meterName}</span>
          </dd>
          <dt>Lasts</dt>
          <dd>
            {formatClock(lengthMs)} <span className="timing-quiet">{formatNumber(lengthMs / 1000, 2)} s</span>
          </dd>
          <dt>Fit into</dt>
          <dd className="timing-row">
            <NumberField
              label="Target length in seconds"
              description="Find the tempo that makes these bars last this many seconds"
              value={fitSeconds}
              min={0.1}
              max={3600}
              step={1}
              fineStep={0.1}
              decimals={2}
              onChange={setFitSeconds}
            />
            <span className="number-unit">s</span>
          </dd>
          <dt>Needs</dt>
          <dd className="timing-row">
            <span>{formatNumber(fitBpm, 2)} BPM</span>
            <SetTempo bpm={fitBpm} />
          </dd>
        </dl>
      </Section>

      <Section label="Speed change">
        <dl className="facts">
          <dt>Shift</dt>
          <dd className="timing-row">
            <NumberField
              label="Pitch shift in semitones"
              description="Speed a recording up or down by this many semitones (varispeed: pitch and tempo move together)"
              value={semitones}
              min={-24}
              max={24}
              step={1}
              fineStep={0.1}
              decimals={2}
              onChange={setSemitones}
            />
            <span className="number-unit">semitones</span>
          </dd>
          <dt>Plays at</dt>
          <dd>
            {formatNumber(shiftBpm(bpm, semitones), 2)} BPM{' '}
            <span className="timing-quiet">{formatNumber(2 ** (semitones / 12) * 100, 2)}% speed</span>
          </dd>
          <dt>To tempo</dt>
          <dd className="timing-row">
            <NumberField
              label="Target tempo in BPM"
              description="How far the current tempo is from this one"
              value={target}
              min={MIN_BPM}
              max={MAX_BPM}
              step={1}
              fineStep={0.1}
              decimals={2}
              onChange={setTargetBpm}
            />
            <span className="number-unit">BPM</span>
          </dd>
          <dt>Change</dt>
          <dd>
            {signed(semitonesBetween(bpm, target), 2)} semitones{' '}
            <span className="timing-quiet">
              {formatNumber((target / bpm) * 100, 2)}% speed, stretch {formatNumber(bpm / target, 4)}×
            </span>
          </dd>
        </dl>
      </Section>
    </Panel>
  )
}
