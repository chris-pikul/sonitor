/**
 * A number field in the panel style: type a value and press Enter (or leave
 * the field) to apply it, Escape to throw the edit away, and the arrow keys to
 * nudge it, with Shift for a finer step.
 *
 * Edits are held back until committed, so a half-typed number ("4" on the
 * way to "432") never reaches the app. Values are kept within `min` and
 * `max` and rounded to `decimals` places; text that is not a number is
 * ignored. Styled by `.number-input` in styles/controls.css.
 */

import { useState } from 'react'
import { Tooltip } from './floating.tsx'

interface NumberFieldProps {
  /** Read by screen readers. */
  readonly label: string
  /** Shown as the tooltip; defaults to the label. */
  readonly description?: string
  readonly value: number
  readonly min: number
  readonly max: number
  /** How far the arrow keys move the value, and how far with Shift held. */
  readonly step: number
  readonly fineStep?: number
  /** Decimal places kept. */
  readonly decimals?: number
  readonly onChange: (value: number) => void
}

export function NumberField({
  label,
  description,
  value,
  min,
  max,
  step,
  fineStep = step,
  decimals = 0,
  onChange,
}: NumberFieldProps) {
  /** The text while it is being edited; `undefined` when not editing, and the field shows `value`. */
  const [draft, setDraft] = useState<string | undefined>(undefined)
  const scale = 10 ** decimals

  /** Applies a value, kept in range and rounded, and stops editing. */
  const commit = (next: number) => {
    if (Number.isFinite(next)) onChange(Math.round(Math.min(max, Math.max(min, next)) * scale) / scale)
    setDraft(undefined)
  }

  return (
    <Tooltip label={description ?? label}>
      <input
        className="number-input"
        type="text"
        inputMode={decimals > 0 ? 'decimal' : 'numeric'}
        aria-label={label}
        value={draft ?? String(value)}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={(event) => event.target.select()}
        onBlur={() => draft !== undefined && commit(Number(draft))}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
          else if (event.key === 'Escape') {
            setDraft(undefined)
            event.currentTarget.blur()
          } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault()
            const amount = (event.shiftKey ? fineStep : step) * (event.key === 'ArrowUp' ? 1 : -1)
            commit(Number(draft ?? value) + amount)
          }
        }}
      />
    </Tooltip>
  )
}
