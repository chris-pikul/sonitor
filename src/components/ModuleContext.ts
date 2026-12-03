/**
 * What a panel needs to know when it is a module in the rack: whether it is
 * folded, where it sits, and how to move, fold or close it. The rack
 * (widgets/rack/Rack.tsx) provides it around each tool; `Panel` reads it and
 * adds the module controls to its title bar. Outside the rack (the chord
 * dock) there is no context and a panel is just a panel.
 */

import { createContext } from 'react'
import type { DragEvent } from 'react'

export interface ModuleControls {
  readonly collapsed: boolean
  /** Position in the rack, from 0, and how many modules there are. */
  readonly index: number
  readonly count: number
  readonly setCollapsed: (collapsed: boolean) => void
  readonly move: (index: number) => void
  readonly close: () => void
  /** Starts dragging the module by its handle. */
  readonly onDragStart: (event: DragEvent<HTMLElement>) => void
  readonly onDragEnd: () => void
}

export const ModuleContext = createContext<ModuleControls | undefined>(undefined)
