/**
 * Chooses the scale the session is working in. The keyboard dims the keys
 * outside it. This is the simplest possible control for that shared state;
 * richer ones (the circle of fifths, the key finder) will set the same field.
 */

import { Group } from '../components/controls.tsx'
import { Select } from '../components/dropdown.tsx'
import type { DropdownSection } from '../components/dropdown.tsx'
import { useStore } from '../lib/store.ts'
import { session } from '../state/session.ts'
import { OCTAVE, SCALE_TYPES, findScaleType, formatDegree, formatNote, spellScale, toChroma } from '../theory/index.ts'

/** Value of the "no scale" option. */
const NONE = ''

/**
 * Scale types grouped by family, each showing its degrees ("1 2 b3 4 5 6 b7")
 * so the list itself explains how the scales differ. "No scale" comes first,
 * in a section of its own.
 */
const TYPE_ITEMS: readonly DropdownSection<string>[] = [
  { options: [{ value: NONE, label: 'No scale' }] },
  ...[...new Set(SCALE_TYPES.map((type) => type.family))].map((family) => ({
    label: family,
    options: SCALE_TYPES.filter((type) => type.family === family).map((type) => ({
      value: type.name,
      label: type.name,
      detail: type.intervals.map((interval) => formatDegree(interval)).join(' '),
    })),
  })),
]

export function ScalePicker() {
  const scale = useStore(session, (state) => state.scale)
  const tonic = scale ? toChroma(scale.tonic) : 0

  // Tonics are offered as the twelve pitch classes, each named the way the
  // selected scale type spells it best (Db major, but C# minor).
  const tonicItems = Array.from({ length: OCTAVE }, (_, chroma) => ({
    value: String(chroma),
    label: scale ? formatNote(spellScale(chroma, scale.type).tonic) : '-',
  }))

  /** Rebuilds the scale from a tonic chroma and a type name, or clears it. */
  const choose = (chroma: number, typeName: string) => {
    const type = findScaleType(typeName)
    session.set({ scale: type ? spellScale(chroma, type) : undefined })
  }

  return (
    <Group label="Scale">
      <Select
        label="Tonic"
        value={String(tonic)}
        items={tonicItems}
        disabled={!scale}
        onChange={(value) => choose(Number(value), scale?.type.name ?? NONE)}
      />
      <Select
        label="Scale type"
        value={scale?.type.name ?? NONE}
        items={TYPE_ITEMS}
        onChange={(value) => choose(tonic, value)}
      />
    </Group>
  )
}
