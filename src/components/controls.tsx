/**
 * Small form controls shared by the widgets' option rows. Styling is in
 * styles/controls.css.
 */

import type { ReactNode } from 'react'

interface ToggleProps {
  readonly pressed: boolean
  readonly onChange: (pressed: boolean) => void
  readonly title?: string
  readonly disabled?: boolean
  readonly children: ReactNode
}

/** A button that stays on or off. */
export function Toggle({ pressed, onChange, title, disabled, children }: ToggleProps) {
  return (
    <button
      type="button"
      className="button"
      aria-pressed={pressed}
      title={title}
      disabled={disabled}
      onClick={() => onChange(!pressed)}
    >
      {children}
    </button>
  )
}

interface SegmentedProps<T extends string> {
  readonly label: string
  readonly value: T
  readonly options: readonly { readonly value: T; readonly label: string; readonly title?: string }[]
  readonly onChange: (value: T) => void
}

/** A row of joined buttons of which exactly one is on: a switch with more than two positions. */
export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <span className="segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="button"
          role="radio"
          aria-checked={option.value === value}
          title={option.title}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </span>
  )
}

interface SelectProps {
  readonly label: string
  readonly value: string
  readonly options: readonly { readonly value: string; readonly label: string }[]
  readonly onChange: (value: string) => void
  readonly disabled?: boolean
}

/** A drop-down list. `label` is read by screen readers and shown as a tooltip. */
export function Select({ label, value, options, onChange, disabled }: SelectProps) {
  return (
    <span className="select">
      <select
        aria-label={label}
        title={label}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          onChange(event.target.value)
          // Give focus back to the page. A focused list would swallow the
          // letter keys that play notes (typing "A" would pick an option).
          event.target.blur()
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  )
}
