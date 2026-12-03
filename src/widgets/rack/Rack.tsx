/**
 * The rack: the tools the user has open, laid out by `Masonry`, in the
 * order saved in the `rack` setting. Each tool's panel gets the module
 * controls through `ModuleContext` (drag, fold, move, close), and after the
 * last module a tile opens the launcher. With nothing open, the rack shows
 * the tool catalog itself.
 *
 * Dragging: a module is dragged by the handle in its title bar and dropped on
 * another, before or after it depending on which half the pointer is over;
 * a bar in the select colour shows where it will land. The module menu does
 * the same from the keyboard or on touch screens, which have no drag.
 *
 * On a phone the modules form one long column, so a strip of tool names
 * across the top jumps to each one.
 */

import { useState } from 'react'
import type { DragEvent } from 'react'
import { Icon } from '../../components/controls.tsx'
import { Masonry } from '../../components/Masonry.tsx'
import { ModuleContext } from '../../components/ModuleContext.ts'
import type { ModuleControls } from '../../components/ModuleContext.ts'
import { useStore } from '../../lib/store.ts'
import { settings } from '../../state/settings.ts'
import { TOOLS, TOOL_IDS, findTool } from '../registry.ts'
import { closeTool, dropTool, moveTool, revealTool, setCollapsed, showLauncher } from './actions.ts'
import { ToolCatalog } from './Launcher.tsx'
import { knownIds } from './model.ts'
import './rack.css'

/** The data type a module drag carries, so drops from elsewhere (files, text) are ignored. */
const DRAG_TYPE = 'application/x-sonitor-tool'

interface DropTarget {
  readonly id: string
  readonly after: boolean
}

export function Rack() {
  const savedRack = useStore(settings, (state) => state.rack)
  const savedCollapsed = useStore(settings, (state) => state.rackCollapsed)
  const ids = knownIds(savedRack, TOOL_IDS)
  const collapsed = new Set(knownIds(savedCollapsed, TOOL_IDS))

  const [dragging, setDragging] = useState<string | undefined>(undefined)
  const [target, setTarget] = useState<DropTarget | undefined>(undefined)

  const endDrag = () => {
    setDragging(undefined)
    setTarget(undefined)
  }

  /** Where a drag over a module would drop: before it in its top half, after it in its bottom half. */
  const onDragOver = (id: string) => (event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer.types.includes(DRAG_TYPE)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const box = event.currentTarget.getBoundingClientRect()
    const after = event.clientY > box.top + box.height / 2
    if (target?.id !== id || target.after !== after) setTarget({ id, after })
  }

  const onDrop = (id: string) => (event: DragEvent<HTMLElement>) => {
    const dragged = event.dataTransfer.getData(DRAG_TYPE)
    if (!dragged) return
    event.preventDefault()
    const after = event.clientY > event.currentTarget.getBoundingClientRect().top + event.currentTarget.offsetHeight / 2
    dropTool(dragged, id, after)
    endDrag()
  }

  if (ids.length === 0) {
    return (
      <div className="rack-empty">
        <p className="panel-subline">No tools open. Choose one to start, or pick a workspace in the header.</p>
        <ToolCatalog />
      </div>
    )
  }

  const tools = ids.map((id) => findTool(id)!)
  const closedCount = TOOLS.length - ids.length

  return (
    <>
      <nav className="rack-nav" aria-label="Jump to a tool">
        {tools.map((tool) => (
          <button key={tool.id} type="button" className="chip" onClick={() => revealTool(tool.id, 'start')}>
            {tool.title}
          </button>
        ))}
        <button type="button" className="chip" aria-label="Add a tool" onClick={showLauncher}>
          +
        </button>
      </nav>
      <div
        className="rack"
        onDragLeave={(event) => {
          // Leaving the rack altogether (not just moving between modules) hides the drop bar.
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setTarget(undefined)
        }}
      >
        <Masonry>
          {[
            ...tools.map((tool, index) => {
              const Component = tool.component
              const controls: ModuleControls = {
                collapsed: collapsed.has(tool.id),
                index,
                count: tools.length,
                setCollapsed: (value) => setCollapsed(tool.id, value),
                move: (to) => moveTool(tool.id, to),
                close: () => closeTool(tool.id),
                onDragStart: (event) => {
                  event.dataTransfer.setData(DRAG_TYPE, tool.id)
                  event.dataTransfer.effectAllowed = 'move'
                  // Drag a picture of the whole module, held where the handle was grabbed.
                  const frame = event.currentTarget.closest<HTMLElement>('.module')
                  if (frame) {
                    const box = frame.getBoundingClientRect()
                    event.dataTransfer.setDragImage(frame, event.clientX - box.left, event.clientY - box.top)
                  }
                  setDragging(tool.id)
                },
                onDragEnd: endDrag,
              }
              const classes = ['module']
              if (dragging === tool.id) classes.push('is-dragging')
              if (target?.id === tool.id && dragging !== tool.id) classes.push(target.after ? 'drop-after' : 'drop-before')
              return (
                <div
                  key={tool.id}
                  className={classes.join(' ')}
                  data-module={tool.id}
                  tabIndex={-1}
                  onDragOver={onDragOver(tool.id)}
                  onDrop={onDrop(tool.id)}
                >
                  <ModuleContext.Provider value={controls}>
                    <Component />
                  </ModuleContext.Provider>
                </div>
              )
            }),
            closedCount > 0 && (
              <div key="add-tool" className="rack-add">
                <button type="button" className="rack-add-button" onClick={showLauncher}>
                  <Icon name="add" />
                  <span>
                    Add a tool <span className="rack-add-count">{closedCount} more available</span>
                  </span>
                </button>
              </div>
            ),
          ]}
        </Masonry>
      </div>
    </>
  )
}
