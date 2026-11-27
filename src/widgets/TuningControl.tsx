/**
 * Sets the tuning every note is played and measured in: a number field for
 * the reference pitch (A4, in Hz), with a menu button attached to it that
 * shows the current temperament and opens a list of presets.
 *
 * The menu has two sections, and each entry shows what it sets beside its
 * name: reference pitches ("Baroque  415 Hz") and temperaments ("Just  pure
 * thirds and fifths"). Both are saved settings; state/tuning.ts turns them
 * into the session's tuning.
 */

import { useState } from 'react'
import { Group } from '../components/controls.tsx'
import { Dropdown } from '../components/dropdown.tsx'
import type { DropdownSection } from '../components/dropdown.tsx'
import { Tooltip } from '../components/floating.tsx'
import { useStore } from '../lib/store.ts'
import { settings } from '../state/settings.ts'
import { MAX_A4, MIN_A4, REFERENCE_PITCHES, TEMPERAMENTS, findTemperament } from '../theory/index.ts'

/** Writes a frequency without trailing zeros: 440, 430.54. */
function formatHz(hz: number): string {
  return String(Math.round(hz * 100) / 100)
}

/*
 * Menu values carry what they set as a prefix, since both sections share one
 * list: "a4:415" sets the reference pitch, "temperament:just" the temperament.
 */
const A4_PREFIX = 'a4:'
const TEMPERAMENT_PREFIX = 'temperament:'

const MENU_ITEMS: readonly DropdownSection<string>[] = [
  {
    label: 'Reference pitch (A4)',
    options: REFERENCE_PITCHES.map(({ name, a4 }) => ({
      value: A4_PREFIX + a4,
      label: name,
      detail: `${formatHz(a4)} Hz`,
    })),
  },
  {
    label: 'Temperament',
    options: TEMPERAMENTS.map(({ id, name, description }) => ({
      value: TEMPERAMENT_PREFIX + id,
      label: name,
      detail: description,
    })),
  },
]

/** Applies a menu choice to the settings. */
function choose(value: string): void {
  if (value.startsWith(A4_PREFIX)) settings.set({ a4: Number(value.slice(A4_PREFIX.length)) })
  else settings.set({ temperament: value.slice(TEMPERAMENT_PREFIX.length) })
}

/** How far the arrow keys move the reference pitch, in Hz: 1, or 0.1 with Shift. */
const STEP = 1
const FINE_STEP = 0.1

export function TuningControl() {
  const a4 = useStore(settings, (state) => state.a4)
  const temperament = useStore(settings, (state) => state.temperament)

  /*
   * What is in the field while it is being edited. The setting only changes
   * when the edit is committed (Enter or leaving the field), so a half-typed
   * number such as "4" never retunes the app. `undefined` means not editing:
   * the field shows the setting.
   */
  const [draft, setDraft] = useState<string | undefined>(undefined)

  /** Stores a new reference pitch, kept within the accepted range and to two decimals. */
  const commit = (hz: number) => {
    if (Number.isFinite(hz)) settings.set({ a4: Math.round(Math.min(MAX_A4, Math.max(MIN_A4, hz)) * 100) / 100 })
    setDraft(undefined)
  }

  return (
    <Group label="Tuning">
      <div className="tuning">
        <Tooltip label={`Reference pitch: A4 in Hz (${MIN_A4} to ${MAX_A4}). Arrow keys nudge it.`}>
          <input
            className="number-input"
            type="text"
            inputMode="decimal"
            aria-label="Reference pitch, A4 in hertz"
            value={draft ?? formatHz(a4)}
            onChange={(event) => setDraft(event.target.value)}
            onFocus={(event) => event.target.select()}
            onBlur={() => draft !== undefined && commit(Number(draft))}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
              else if (event.key === 'Escape') {
                setDraft(undefined) // throw the edit away
                event.currentTarget.blur()
              } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                event.preventDefault()
                const step = (event.shiftKey ? FINE_STEP : STEP) * (event.key === 'ArrowUp' ? 1 : -1)
                commit(Number(draft ?? a4) + step)
              }
            }}
          />
        </Tooltip>
        <span className="number-unit" aria-hidden="true">
          Hz
        </span>
        <Dropdown
          label="Tuning presets"
          items={MENU_ITEMS}
          isChecked={(value) => value === A4_PREFIX + a4 || value === TEMPERAMENT_PREFIX + temperament}
          onChoose={choose}
          trigger={(open, props) => (
            <button
              type="button"
              className="button select-button attached"
              aria-label={`Tuning presets. Temperament: ${findTemperament(temperament).name}`}
              data-open={open}
              {...props}
            >
              <span className="select-value">{findTemperament(temperament).name}</span>
            </button>
          )}
        />
      </div>
    </Group>
  )
}
