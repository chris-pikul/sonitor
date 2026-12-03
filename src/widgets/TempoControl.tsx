/**
 * Sets the working tempo for the whole app: a BPM number field and a tap
 * button. Progression playback and the timing calculator both follow it.
 *
 * Tap the button in time (at least twice) to set the tempo from the taps. A
 * pause of more than two seconds starts a new count, and only the last few
 * taps count, so the tempo follows a change in pace.
 */

import { useRef } from 'react'
import { Group } from '../components/controls.tsx'
import { Tooltip } from '../components/floating.tsx'
import { NumberField } from '../components/NumberField.tsx'
import { useStore } from '../lib/store.ts'
import { settings } from '../state/settings.ts'
import { MAX_BPM, MIN_BPM, bpmFromTaps } from '../theory/index.ts'

/** A gap longer than this between taps starts a new count. */
const TAP_RESET_MS = 2000
/** How many recent taps the tempo is averaged over. */
const TAP_WINDOW = 8

export function TempoControl() {
  const bpm = useStore(settings, (state) => state.bpm)
  const taps = useRef<number[]>([])

  const tap = () => {
    const now = performance.now()
    const recent = taps.current
    if (recent.length > 0 && now - recent[recent.length - 1] > TAP_RESET_MS) recent.length = 0
    recent.push(now)
    if (recent.length > TAP_WINDOW) recent.shift()
    const tapped = bpmFromTaps(recent)
    if (tapped !== undefined) settings.set({ bpm: Math.round(Math.min(MAX_BPM, Math.max(MIN_BPM, tapped))) })
  }

  return (
    <Group label="Tempo">
      <div className="tempo">
        <NumberField
          label="Tempo in beats per minute"
          description={`Tempo in BPM (${MIN_BPM} to ${MAX_BPM}). Arrow keys nudge it, Shift for tenths.`}
          value={bpm}
          min={MIN_BPM}
          max={MAX_BPM}
          step={1}
          fineStep={0.1}
          decimals={1}
          onChange={(value) => settings.set({ bpm: value })}
        />
        <span className="number-unit" aria-hidden="true">
          BPM
        </span>
        <Tooltip label="Tap in time to set the tempo">
          <button type="button" className="button" onPointerDown={tap} onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              if (!event.repeat) tap()
            }
          }}>
            Tap
          </button>
        </Tooltip>
      </div>
    </Group>
  )
}
