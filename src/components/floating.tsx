/**
 * Floating elements: tooltips, popovers, and modal dialogs, built on
 * Floating UI (https://floating-ui.com). Floating UI does the hard parts:
 * positioning next to an anchor and keeping it on screen, opening on hover,
 * focus, or click, closing on Escape or an outside click, and trapping focus
 * in a dialog. These components fix the app's look and choices on top of it.
 *
 * Everything floating is rendered in a portal at the end of the page, so it is
 * never clipped by a scrolling parent such as the keyboard's option row.
 * Styling is in styles/floating.css.
 */

import {
  FloatingArrow,
  FloatingDelayGroup,
  FloatingFocusManager,
  FloatingOverlay,
  FloatingPortal,
  arrow,
  autoUpdate,
  flip,
  offset,
  shift,
  useClick,
  useDelayGroup,
  useDismiss,
  useFloating,
  useFocus,
  useHover,
  useId,
  useInteractions,
  useRole,
} from '@floating-ui/react'
import type { Placement } from '@floating-ui/react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { IconButton } from './controls.tsx'

/** Gap in pixels between a floating element and its anchor. */
const GAP = 8

/** Pixels kept clear between a floating element and the edge of the window. */
const EDGE_PADDING = 8

/** Size in pixels of the triangle on a tooltip that points at what it describes. */
const ARROW_WIDTH = 8
const ARROW_HEIGHT = 4

/** Milliseconds the pointer must rest on something before its tooltip opens, and linger after leaving. */
const TOOLTIP_DELAY = { open: 500, close: 100 }

/**
 * Positioning shared by tooltips and popovers: offset from the anchor, flip
 * to the other side when there is no room, slide along to stay on screen.
 */
const ANCHORED = [offset(GAP), flip({ padding: EDGE_PADDING }), shift({ padding: EDGE_PADDING })]

/**
 * Groups tooltips so that once one has opened, moving to a neighbour opens
 * its tooltip straight away instead of waiting the full delay again. Wrap the
 * whole app in it once.
 */
export function TooltipGroup({ children }: { readonly children: ReactNode }) {
  return <FloatingDelayGroup delay={TOOLTIP_DELAY}>{children}</FloatingDelayGroup>
}

// ---------------------------------------------------------------------------
// Tooltip
// ---------------------------------------------------------------------------

interface TooltipProps {
  /** The tooltip's text. */
  readonly label: string
  readonly placement?: Placement
  /** Keeps the tooltip closed, for example while the control has a list of its own open. */
  readonly disabled?: boolean
  /** The element the tooltip describes. */
  readonly children: ReactNode
}

/**
 * Shows `label` in a small box, with a triangle pointing at `children`, while
 * the pointer rests on them or keyboard focus is in them.
 *
 * The tooltip is a visual aid only and hidden from screen readers: the
 * control it wraps must carry its own accessible name (`aria-label`), which
 * is usually the same text.
 *
 * `children` are wrapped in an inline span that listens for the pointer,
 * because a disabled button receives no pointer events of its own; the
 * stylesheet lets the pointer pass through disabled controls to the span, so
 * a disabled control can still explain itself.
 */
export function Tooltip({ label, placement = 'top', disabled = false, children }: TooltipProps) {
  const [open, setOpen] = useState(false)
  // The arrow element is kept in state, so positioning re-runs once it exists.
  const [arrowElement, setArrowElement] = useState<SVGSVGElement | null>(null)
  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement,
    // The arrow middleware comes after the others, so the triangle is placed
    // against the tooltip's final position, still pointing at the anchor
    // after the tooltip has flipped or slid to stay on screen.
    middleware: [...ANCHORED, arrow({ element: arrowElement })],
    whileElementsMounted: autoUpdate,
  })
  const { delay } = useDelayGroup(context)
  const { getReferenceProps, getFloatingProps } = useInteractions([
    useHover(context, { delay, move: false, enabled: !disabled }),
    useFocus(context, { enabled: !disabled }),
    // Escape hides the tooltip but carries on, so the same press also closes
    // the dialog or popover the tooltip's control sits in.
    useDismiss(context, { bubbles: true }),
  ])
  const shown = open && !disabled

  return (
    <>
      <span className="tooltip-anchor" ref={refs.setReference} {...getReferenceProps()}>
        {children}
      </span>
      {shown && (
        <FloatingPortal>
          <div
            className="tooltip"
            ref={refs.setFloating}
            style={floatingStyles}
            aria-hidden="true"
            {...getFloatingProps()}
          >
            {label}
            {/* A triangle on the side facing the anchor, so it is clear what the tooltip belongs to. */}
            <FloatingArrow
              ref={setArrowElement}
              context={context}
              className="tooltip-arrow"
              width={ARROW_WIDTH}
              height={ARROW_HEIGHT}
            />
          </div>
        </FloatingPortal>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Popover
// ---------------------------------------------------------------------------

interface PopoverProps {
  /** Names the popover for screen readers. */
  readonly label: string
  /**
   * Draws the anchor. It receives whether the popover is open and the props
   * to spread on the element that should open it (a button, usually), which
   * wire up the click, the reference, and the ARIA attributes.
   */
  readonly anchor: (open: boolean, props: Record<string, unknown>) => ReactNode
  readonly placement?: Placement
  /**
   * Whether clicking outside closes it. Turn off for a popover the user works
   * alongside, such as one that collects notes played on the keyboard.
   */
  readonly closeOnOutsideClick?: boolean
  /** Controlled use: pass both of these to own the open state. */
  readonly open?: boolean
  readonly onOpenChange?: (open: boolean) => void
  readonly children: ReactNode
}

/**
 * A panel that opens next to its anchor on click and closes on Escape, on an
 * outside click (unless turned off), or when the anchor is clicked again.
 * Focus moves into it on open and back to the anchor on close, but is not
 * trapped: the rest of the page stays usable.
 */
export function Popover({
  label,
  anchor,
  placement = 'bottom-end',
  closeOnOutsideClick = true,
  open: controlledOpen,
  onOpenChange,
  children,
}: PopoverProps) {
  const [ownOpen, setOwnOpen] = useState(false)
  const open = controlledOpen ?? ownOpen
  const setOpen = onOpenChange ?? setOwnOpen

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement,
    middleware: ANCHORED,
    whileElementsMounted: autoUpdate,
  })
  const { getReferenceProps, getFloatingProps } = useInteractions([
    useClick(context),
    useDismiss(context, { outsidePress: closeOnOutsideClick }),
    useRole(context, { role: 'dialog' }),
  ])

  return (
    <>
      {anchor(open, { ref: refs.setReference, ...getReferenceProps() })}
      {open && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false}>
            <div
              className="popover"
              ref={refs.setFloating}
              style={floatingStyles}
              aria-label={label}
              {...getFloatingProps()}
            >
              {children}
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Dialog
// ---------------------------------------------------------------------------

interface DialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  /** Shown in the dialog's title bar and used as its accessible name. */
  readonly title: string
  readonly children: ReactNode
}

/**
 * A modal dialog: centred over a dimmed page, which cannot be scrolled or
 * reached with the keyboard until the dialog closes. Closes on Escape, on a
 * click on the dimmed page, or with its close button. Always controlled,
 * since what opens a dialog varies.
 */
export function Dialog({ open, onOpenChange, title, children }: DialogProps) {
  const titleId = useId()
  const { refs, context } = useFloating({ open, onOpenChange })
  const { getFloatingProps } = useInteractions([
    useDismiss(context, { outsidePressEvent: 'mousedown' }),
    useRole(context, { role: 'dialog' }),
  ])

  if (!open) return null
  return (
    <FloatingPortal>
      <FloatingOverlay className="dialog-overlay" lockScroll>
        <FloatingFocusManager context={context}>
          <div className="dialog" ref={refs.setFloating} aria-labelledby={titleId} {...getFloatingProps()}>
            <header className="dialog-header">
              <h2 className="dialog-title" id={titleId}>
                {title}
              </h2>
              <IconButton icon="close" label="Close (Esc)" onClick={() => onOpenChange(false)} />
            </header>
            <div className="dialog-body">{children}</div>
          </div>
        </FloatingFocusManager>
      </FloatingOverlay>
    </FloatingPortal>
  )
}
