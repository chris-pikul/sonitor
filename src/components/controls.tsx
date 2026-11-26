/**
 * Small form controls shared by the widgets' option rows. Styling is in
 * styles/controls.css.
 *
 * Descriptions are shown with `Tooltip` (components/floating.tsx), never the
 * native `title` attribute, so they look like the rest of the app and appear
 * for keyboard focus too.
 */

import type { CSSProperties, ReactNode } from 'react'
import { Tooltip } from './floating.tsx'
import { ICONS, ICON_VIEW_BOX } from './icons.ts'
import type { IconName } from './icons.ts'

/**
 * Draws an icon from icons.ts. It takes the text colour of whatever it is in
 * and is hidden from screen readers, so the element around it must carry the
 * accessible name.
 */
export function Icon({ name }: { readonly name: IconName }) {
  return (
    <svg className="icon" viewBox={ICON_VIEW_BOX} aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  )
}

interface IconButtonProps {
  readonly icon: IconName
  /** What the button does. Shown as a tooltip and read by screen readers, since there is no visible text. */
  readonly label: string
  readonly onClick: () => void
  /** Give this to make the button a toggle: it then shows as on or off. */
  readonly pressed?: boolean
  readonly disabled?: boolean
  /** Draws a diagonal line through the icon, meaning the thing it stands for is blocked or unavailable. */
  readonly struck?: boolean
}

/** A square button showing only an icon. With `pressed` it is an on/off toggle. */
export function IconButton({ icon, label, onClick, pressed, disabled, struck }: IconButtonProps) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        className={struck ? 'button icon-button is-struck' : 'button icon-button'}
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        onClick={onClick}
      >
        <Icon name={icon} />
      </button>
    </Tooltip>
  )
}

interface GroupProps {
  readonly label: string
  /** Sends the group to the far end of the row. */
  readonly end?: boolean
  readonly children: ReactNode
}

/**
 * A labelled section of an option row, laid out like a section of a synth's
 * front panel: a tiny caption printed above its controls, with a hairline
 * dividing it from the section before.
 */
export function Group({ label, end, children }: GroupProps) {
  return (
    <div className={end ? 'group push-end' : 'group'} role="group" aria-label={label}>
      <span className="group-label" aria-hidden="true">
        {label}
      </span>
      <div className="group-controls">{children}</div>
    </div>
  )
}

interface ToggleProps {
  readonly pressed: boolean
  readonly onChange: (pressed: boolean) => void
  /** A longer description than the button's text, shown as a tooltip and read after the name. */
  readonly description?: string
  readonly disabled?: boolean
  readonly children: ReactNode
}

/** A text button that stays on or off. For an icon, use `IconButton` with `pressed`. */
export function Toggle({ pressed, onChange, description, disabled, children }: ToggleProps) {
  const button = (
    <button
      type="button"
      className="button"
      aria-pressed={pressed}
      aria-description={description}
      disabled={disabled}
      onClick={() => onChange(!pressed)}
    >
      {children}
    </button>
  )
  return description ? <Tooltip label={description}>{button}</Tooltip> : button
}

interface SwitchProps<T extends string> {
  readonly label: string
  readonly value: T
  /** The positions from left to right. The first is treated as "off". */
  readonly options: readonly { readonly value: T; readonly label: string }[]
  readonly onChange: (value: T) => void
  readonly disabled?: boolean
}

/**
 * A slide switch with a position for each option, drawn like the switches on
 * old synths and audio gear: a slot with a block that sits in one of a few
 * places. The positions are not labelled on screen; their names are in the
 * tooltip and read out by screen readers.
 *
 * It is a native range input underneath, which already has the behaviour
 * wanted: click a position, drag the block, or use the arrow keys.
 */
export function Switch<T extends string>({ label, value, options, onChange, disabled }: SwitchProps<T>) {
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )
  const current = options[index].label
  return (
    <Tooltip label={`${label}: ${current}`}>
      <input
        type="range"
        className="switch"
        min={0}
        max={options.length - 1}
        step={1}
        value={index}
        aria-label={label}
        aria-valuetext={current}
        // The stylesheet sizes the slot from the number of positions and
        // colours the block when the switch is away from "off".
        style={{ '--positions': options.length } as CSSProperties}
        data-on={index > 0}
        disabled={disabled}
        onChange={(event) => onChange(options[Number(event.target.value)].value)}
      />
    </Tooltip>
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
    <Tooltip label={label}>
      <span className="select">
        <select
          aria-label={label}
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
    </Tooltip>
  )
}
