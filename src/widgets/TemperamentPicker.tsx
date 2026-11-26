/**
 * Chooses the temperament every note is tuned to. The choice is saved in the
 * settings; state/tuning.ts turns it into the session's tuning, measured from
 * the selected scale's tonic.
 */

import { Group, Select } from '../components/controls.tsx'
import { useStore } from '../lib/store.ts'
import { settings } from '../state/settings.ts'
import { TEMPERAMENTS } from '../theory/index.ts'

const OPTIONS = TEMPERAMENTS.map(({ id, name }) => ({ value: id, label: name }))

export function TemperamentPicker() {
  const temperament = useStore(settings, (state) => state.temperament)
  return (
    <Group label="Temperament">
      <Select
        label="Temperament (tuned from the scale's tonic)"
        value={temperament}
        options={OPTIONS}
        onChange={(value) => settings.set({ temperament: value })}
      />
    </Group>
  )
}
