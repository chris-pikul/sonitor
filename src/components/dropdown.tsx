/**
 * Drop-down lists: a button that opens a list of options next to it.
 *
 * `Dropdown` is the engine and `Select` is the everyday form of it. They
 * replace the browser's native `<select>`, which cannot show more than one
 * line per option, cannot be styled, and swallows the letter keys that play
 * notes. Here every option can carry a second, quieter piece of text (its
 * `detail`), options can be split into captioned sections, and the list is
 * drawn like every other panel in the app.
 *
 * Built on Floating UI (see floating.tsx): the list is positioned against
 * the button and kept on screen, and the keyboard works as in a native list:
 * arrow keys move, Enter or Space chooses, typing jumps to a matching option,
 * Escape closes. Styling is in styles/dropdown.css.
 */

import {
  FloatingFocusManager,
  FloatingPortal,
  autoUpdate,
  flip,
  offset,
  shift,
  size,
  useClick,
  useDismiss,
  useFloating,
  useId,
  useInteractions,
  useListNavigation,
  useRole,
  useTypeahead,
} from '@floating-ui/react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Tooltip } from './floating.tsx'

/** One choice in a list. */
export interface DropdownOption<T> {
  readonly value: T
  readonly label: string
  /** Secondary text shown after the label, such as what a preset sets or a scale's degrees. */
  readonly detail?: string
  readonly disabled?: boolean
}

/** A captioned run of options. */
export interface DropdownSection<T> {
  /** Shown above the section's options. Leave out for a section with no caption. */
  readonly label?: string
  readonly options: readonly DropdownOption<T>[]
}

/** Options for a list: either a plain list or a list of sections. */
export type DropdownItems<T> = readonly DropdownOption<T>[] | readonly DropdownSection<T>[]

/** Turns either form of `DropdownItems` into sections. */
function toSections<T>(items: DropdownItems<T>): readonly DropdownSection<T>[] {
  if (items.length === 0) return []
  return 'options' in items[0]
    ? (items as readonly DropdownSection<T>[])
    : [{ options: items as readonly DropdownOption<T>[] }]
}

/** Every option across the sections, in order. Keyboard navigation counts through this. */
function flattenItems<T>(items: DropdownItems<T>): DropdownOption<T>[] {
  return toSections(items).flatMap((section) => section.options)
}

/** Gap in pixels between the button and the list. */
const GAP = 4

/** Pixels kept clear between the list and the edge of the window. */
const EDGE_PADDING = 8

/** The list is never shorter than this, in pixels, even when little room is left. */
const MIN_LIST_HEIGHT = 160

export interface DropdownProps<T> {
  /** Names the list for screen readers and is shown as the button's tooltip. */
  readonly label: string
  readonly items: DropdownItems<T>
  /** Whether an option shows as chosen (a check mark, and where the list opens). */
  readonly isChecked: (value: T) => boolean
  readonly onChoose: (value: T) => void
  /**
   * Draws the button. It receives whether the list is open and the props to
   * spread on the button, which wire up the click, positioning, and ARIA.
   */
  readonly trigger: (open: boolean, props: Record<string, unknown>) => ReactNode
}

/**
 * The drop-down engine: any button, any list. Choosing an option calls
 * `onChoose` and closes the list, returning focus to the button.
 */
export function Dropdown<T>({ label, items, isChecked, onChoose, trigger }: DropdownProps<T>) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const listId = useId()

  const sections = toSections(items)
  const options = sections.flatMap((section) => section.options)
  const checkedIndex = options.findIndex((option) => isChecked(option.value))

  /** The option elements and their labels, by index, for keyboard navigation and typeahead. */
  const elementsRef = useRef<(HTMLElement | null)[]>([])
  const labelsRef = useRef<(string | null)[]>([])

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: 'bottom-start',
    middleware: [
      offset(GAP),
      flip({ padding: EDGE_PADDING }),
      shift({ padding: EDGE_PADDING }),
      // At least as wide as the button, and no taller than the room left on screen.
      size({
        padding: EDGE_PADDING,
        apply({ rects, elements, availableHeight }) {
          elements.floating.style.minWidth = `${rects.reference.width}px`
          elements.floating.style.maxHeight = `${Math.max(MIN_LIST_HEIGHT, availableHeight)}px`
        },
      }),
    ],
    whileElementsMounted: autoUpdate,
  })

  const disabledIndices = options.flatMap((option, index) => (option.disabled ? [index] : []))
  const { getReferenceProps, getFloatingProps, getItemProps } = useInteractions([
    useClick(context),
    useDismiss(context),
    useRole(context, { role: 'listbox' }),
    useListNavigation(context, {
      listRef: elementsRef,
      activeIndex,
      selectedIndex: checkedIndex < 0 ? null : checkedIndex,
      onNavigate: setActiveIndex,
      disabledIndices,
      loop: true,
    }),
    useTypeahead(context, {
      listRef: labelsRef,
      activeIndex,
      selectedIndex: checkedIndex < 0 ? null : checkedIndex,
      onMatch: open ? setActiveIndex : undefined,
    }),
  ])

  const choose = (option: DropdownOption<T>) => {
    if (option.disabled) return
    onChoose(option.value)
    setOpen(false)
  }

  // Options are numbered across sections: each section starts where the one before it ended.
  const sectionStarts = sections.map((_, sectionIndex) =>
    sections.slice(0, sectionIndex).reduce((count, section) => count + section.options.length, 0),
  )
  const renderOption = (option: DropdownOption<T>, optionIndex: number) => {
    const checked = isChecked(option.value)
    return (
      <div
        key={optionIndex}
        ref={(node) => {
          elementsRef.current[optionIndex] = node
          labelsRef.current[optionIndex] = option.label
        }}
        className="dropdown-option"
        role="option"
        aria-selected={checked}
        aria-disabled={option.disabled}
        data-active={activeIndex === optionIndex}
        tabIndex={activeIndex === optionIndex ? 0 : -1}
        {...getItemProps({
          onClick: () => choose(option),
          onKeyDown: (event) => {
            // Space chooses, unless the user is in the middle of typing a name to jump to.
            const typing = context.dataRef.current.typing
            if (event.key === 'Enter' || (event.key === ' ' && !typing)) {
              event.preventDefault()
              choose(option)
            }
          },
        })}
      >
        {/* A small square marks the chosen option, like the tonic marker on the keys. */}
        <span className="dropdown-check" aria-hidden="true" />
        <span className="dropdown-label">{option.label}</span>
        {option.detail && <span className="dropdown-detail">{option.detail}</span>}
      </div>
    )
  }

  return (
    <>
      {/* The tooltip would sit on top of the open list, so it is switched off while the list is open. */}
      <Tooltip label={label} disabled={open}>
        {trigger(open, { ref: refs.setReference, 'aria-controls': listId, ...getReferenceProps() })}
      </Tooltip>
      {open && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false}>
            <div
              className="dropdown-list"
              id={listId}
              ref={refs.setFloating}
              style={floatingStyles}
              aria-label={label}
              {...getFloatingProps()}
            >
              {sections.map((section, sectionIndex) => (
                <div className="dropdown-section" role="group" aria-label={section.label} key={sectionIndex}>
                  {section.label && (
                    <div className="dropdown-section-label" aria-hidden="true">
                      {section.label}
                    </div>
                  )}
                  {section.options.map((option, index) => renderOption(option, sectionStarts[sectionIndex] + index))}
                </div>
              ))}
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  )
}

interface SelectProps<T extends string> {
  readonly label: string
  readonly value: T
  readonly items: DropdownItems<T>
  readonly onChange: (value: T) => void
  readonly disabled?: boolean
}

/**
 * Chooses one value from a list: a button showing the current choice, which
 * opens the list. The everyday drop-down; use `Dropdown` directly for a
 * custom button. If `value` is not among the options, the button shows "-".
 */
export function Select<T extends string>({ label, value, items, onChange, disabled }: SelectProps<T>) {
  const current = flattenItems(items).find((option) => option.value === value)
  return (
    <Dropdown
      label={label}
      items={items}
      isChecked={(candidate) => candidate === value}
      onChoose={onChange}
      trigger={(open, props) => (
        <button
          type="button"
          className="button select-button"
          aria-label={`${label}: ${current?.label ?? 'none'}`}
          data-open={open}
          disabled={disabled}
          {...props}
        >
          <span className="select-value">{current?.label ?? '-'}</span>
        </button>
      )}
    />
  )
}
