/**
 * The guitar's section of the instrument panel: a drop-down of preset
 * tunings, and a settings button that opens a dialog to build a custom
 * tuning string by string and choose how many strings there are.
 *
 * Both are disabled while the panel shows only the piano.
 */

import { useState } from 'react'
import { Group, IconButton } from '../../components/controls.tsx'
import { Select } from '../../components/dropdown.tsx'
import type { DropdownOption } from '../../components/dropdown.tsx'
import { Dialog } from '../../components/floating.tsx'
import { useStore } from '../../lib/store.ts'
import { settings } from '../../state/settings.ts'
import {
  GUITAR_TUNINGS,
  MAX_STRINGS,
  MAX_STRING_MIDI,
  MIN_STRINGS,
  MIN_STRING_MIDI,
  STANDARD_GUITAR_TUNING,
  addString,
  formatGuitarTuning,
  formatNote,
  formatTuningName,
  removeString,
  retuneString,
  toGuitarTuning,
  toMidi,
} from '../../theory/index.ts'
import type { GuitarTuning } from '../../theory/index.ts'
import { useGuitarTuning } from './hooks.ts'

/** Stores a tuning in the settings. */
function save(tuning: GuitarTuning): void {
  settings.set({ guitarTuning: formatGuitarTuning(tuning) })
}

/** The presets, each showing its notes; plus the current tuning as "Custom" if it is not one of them. */
function tuningItems(current: string): DropdownOption<string>[] {
  const presets = GUITAR_TUNINGS.map(({ name, notes }) => ({
    value: notes,
    label: name,
    detail: formatTuningName(toGuitarTuning(notes)),
  }))
  if (presets.some((preset) => preset.value === current)) return presets
  return [{ value: current, label: 'Custom', detail: formatTuningName(toGuitarTuning(current)) }, ...presets]
}

/**
 * The custom tuning editor shown in the dialog. Changes apply as they are
 * made, so the neck below the dialog's backdrop retunes live.
 */
function TuningEditor({ tuning }: { readonly tuning: GuitarTuning }) {
  const current = formatGuitarTuning(tuning)
  // Strings are listed highest first and numbered the guitarist's way: string 1 is the highest.
  const rows = tuning.map((note, index) => ({ note, index })).reverse()

  return (
    <div className="tuning-editor">
      <div className="tuning-editor-row">
        <span className="tuning-editor-label">Preset</span>
        <Select
          label="Preset tuning"
          value={current}
          items={tuningItems(current)}
          onChange={(value) => save(toGuitarTuning(value))}
        />
      </div>

      <div className="tuning-editor-row">
        <span className="tuning-editor-label">Strings</span>
        <IconButton
          icon="remove"
          label="Remove the lowest string"
          disabled={tuning.length <= MIN_STRINGS}
          onClick={() => save(removeString(tuning))}
        />
        <output className="readout">{tuning.length}</output>
        <IconButton
          icon="add"
          label="Add a string a fourth below the lowest"
          disabled={tuning.length >= MAX_STRINGS}
          onClick={() => save(addString(tuning))}
        />
      </div>

      <ol className="tuning-editor-strings">
        {rows.map(({ note, index }, row) => (
          <li key={index} className="tuning-editor-row">
            <span className="tuning-editor-label">String {row + 1}</span>
            <IconButton
              icon="remove"
              label={`Tune string ${row + 1} down a semitone`}
              disabled={toMidi(note) <= MIN_STRING_MIDI}
              onClick={() => save(retuneString(tuning, index, -1))}
            />
            <output className="readout">{formatNote(note)}</output>
            <IconButton
              icon="add"
              label={`Tune string ${row + 1} up a semitone`}
              disabled={toMidi(note) >= MAX_STRING_MIDI}
              onClick={() => save(retuneString(tuning, index, 1))}
            />
          </li>
        ))}
      </ol>

      <div className="tuning-editor-actions">
        <button
          type="button"
          className="button"
          disabled={current === STANDARD_GUITAR_TUNING}
          onClick={() => settings.set({ guitarTuning: STANDARD_GUITAR_TUNING })}
        >
          Reset to standard
        </button>
      </div>
    </div>
  )
}

export function GuitarControls() {
  const view = useStore(settings, (state) => state.instrumentView)
  const tuning = useGuitarTuning()
  const [editing, setEditing] = useState(false)
  const current = formatGuitarTuning(tuning)
  const off = view === 'piano'

  return (
    <Group label="Guitar">
      <Select
        label="Guitar tuning"
        value={current}
        items={tuningItems(current)}
        disabled={off}
        onChange={(value) => save(toGuitarTuning(value))}
      />
      <IconButton
        icon="settings"
        label="Custom tuning and string count"
        disabled={off}
        onClick={() => setEditing(true)}
      />
      <Dialog open={editing} onOpenChange={setEditing} title="Guitar tuning">
        <TuningEditor tuning={tuning} />
      </Dialog>
    </Group>
  )
}
