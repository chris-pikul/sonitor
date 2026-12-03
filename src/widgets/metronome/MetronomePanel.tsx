/**
 * The metronome: clicks at the app's tempo in the chosen time signature,
 * with a light for each count of the bar.
 *
 * Tempo is the header's; the time signature is shared with the timing
 * calculator. Subdivisions add quieter clicks between the counts, and the
 * accent marks the bar's first count (and the pulse of compound time). The
 * clicks themselves are scheduled by input/metronome.ts. Closing the tool
 * stops the metronome.
 */

import { useEffect } from 'react'
import { IconButton, Toggle } from '../../components/controls.tsx'
import { Select } from '../../components/dropdown.tsx'
import { Panel } from '../../components/Panel.tsx'
import { metronomeState, stopMetronome, toggleMetronome } from '../../input/metronome.ts'
import { useStore } from '../../lib/store.ts'
import { settings } from '../../state/settings.ts'
import { METERS, formatMeter, formatNumber, parseMeter } from '../../theory/index.ts'
import './metronome.css'

const METER_ITEMS = METERS.map((meter) => ({ value: formatMeter(meter), label: formatMeter(meter) }))

const SUBDIVISIONS = [
  { value: '1', label: 'Counts only' },
  { value: '2', label: 'Halves', detail: 'two per count' },
  { value: '3', label: 'Triplets', detail: 'three per count' },
  { value: '4', label: 'Quarters', detail: 'four per count' },
]

export function MetronomePanel() {
  const playing = useStore(metronomeState, (state) => state.playing)
  const count = useStore(metronomeState, (state) => state.count)
  const sub = useStore(metronomeState, (state) => state.sub)
  const bpm = useStore(settings, (state) => state.bpm)
  const meterText = useStore(settings, (state) => state.meter)
  const subdivision = useStore(settings, (state) => state.metronomeSubdivision)
  const accent = useStore(settings, (state) => state.metronomeAccent)
  const meter = parseMeter(meterText) ?? METERS[0]
  const compound = meter.unit === 8 && meter.count % 3 === 0 && meter.count > 3

  // Closing the tool stops the clicks.
  useEffect(() => stopMetronome, [])

  return (
    <Panel
      title="Metronome"
      controls={
        <IconButton icon={playing ? 'stop' : 'play'} label={playing ? 'Stop' : 'Start'} onClick={toggleMetronome} />
      }
    >
      <div className="metronome-display">
        <span className="metronome-bpm">{formatNumber(bpm)}</span>
        <span className="number-unit">BPM</span>
        <span className="quiet">(set in the header)</span>
      </div>

      <ol className="metronome-lights" aria-label={`Count ${count + 1} of ${meter.count}`}>
        {Array.from({ length: meter.count }, (_, index) => {
          const classes = ['metronome-light']
          if (accent && (index === 0 || (compound && index % 3 === 0))) classes.push('is-accent')
          if (index === count) classes.push(sub === 0 ? 'is-on' : 'is-sub')
          return (
            <li key={index} className={classes.join(' ')}>
              {index + 1}
            </li>
          )
        })}
      </ol>

      <div className="control-row">
        <Select label="Time signature" value={formatMeter(meter)} items={METER_ITEMS} onChange={(value) => settings.set({ meter: value })} />
        <Select
          label="Subdivision"
          value={String(subdivision)}
          items={SUBDIVISIONS}
          onChange={(value) => settings.set({ metronomeSubdivision: Number(value) })}
        />
        <Toggle
          pressed={accent}
          onChange={(value) => settings.set({ metronomeAccent: value })}
          description="Accent the first count of each bar"
        >
          Accent
        </Toggle>
      </div>
    </Panel>
  )
}
