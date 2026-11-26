/**
 * Chooses the scale the session is working in. The keyboard dims the keys
 * outside it. This is the simplest possible control for that shared state;
 * richer ones (the circle of fifths, the key finder) will set the same field.
 */

import { Select } from '../components/controls.tsx'
import { useStore } from '../lib/store.ts'
import { session } from '../state/session.ts'
import { OCTAVE, SCALE_TYPES, findScaleType, formatNote, spellScale, toChroma } from '../theory/index.ts'

/** Value of the "no scale" option. */
const NONE = ''

const TYPE_OPTIONS = [
  { value: NONE, label: 'No scale' },
  ...SCALE_TYPES.map((type) => ({ value: type.name, label: type.name })),
]

export function ScalePicker() {
  const scale = useStore(session, (state) => state.scale)
  const tonic = scale ? toChroma(scale.tonic) : 0

  // Tonics are offered as the twelve pitch classes, each named the way the
  // selected scale type spells it best (Db major, but C# minor).
  const tonicOptions = Array.from({ length: OCTAVE }, (_, chroma) => ({
    value: String(chroma),
    label: scale ? formatNote(spellScale(chroma, scale.type).tonic) : '-',
  }))

  /** Rebuilds the scale from a tonic chroma and a type name, or clears it. */
  const choose = (chroma: number, typeName: string) => {
    const type = findScaleType(typeName)
    session.set({ scale: type ? spellScale(chroma, type) : undefined })
  }

  return (
    <div className="field" role="group" aria-label="Scale">
      <span>Scale</span>
      <Select
        label="Tonic"
        value={String(tonic)}
        options={tonicOptions}
        disabled={!scale}
        onChange={(value) => choose(Number(value), scale?.type.name ?? NONE)}
      />
      <Select label="Scale type" value={scale?.type.name ?? NONE} options={TYPE_OPTIONS} onChange={(value) => choose(tonic, value)} />
    </div>
  )
}
