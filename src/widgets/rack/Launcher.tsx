/**
 * The tool launcher: the catalog of every tool, grouped by category, each a
 * card with its icon, name and what it does. Choosing a card opens the tool
 * in the rack, or scrolls to it if it is already open.
 *
 * `ToolCatalog` is the grid itself, which the empty rack also shows;
 * `Launcher` floats it over the modules (like the key finder, never over the
 * instruments) when the header's Tools button or the rack's Add tile asks.
 * `LauncherButton` is that header button.
 */

import { useEffect } from 'react'
import { Icon, IconButton, Toggle } from '../../components/controls.tsx'
import { PALETTE_SHORTCUT } from '../../lib/platform.ts'
import { useStore } from '../../lib/store.ts'
import { settings } from '../../state/settings.ts'
import { ui } from '../../state/ui.ts'
import { CATEGORIES, TOOLS, TOOL_IDS } from '../registry.ts'
import { openTool, showLauncher } from './actions.ts'
import { knownIds } from './model.ts'
import './rack.css'

export function ToolCatalog() {
  const savedRack = useStore(settings, (state) => state.rack)
  const open = new Set(knownIds(savedRack, TOOL_IDS))

  return (
    <div className="catalog">
      {CATEGORIES.map((category) => {
        const tools = TOOLS.filter((tool) => tool.category === category.id)
        if (tools.length === 0) return null
        return (
          <section key={category.id} className="catalog-group" aria-label={category.label}>
            <h3 className="panel-section-label">{category.label}</h3>
            <ul className="catalog-cards">
              {tools.map((tool) => (
                <li key={tool.id}>
                  <button
                    type="button"
                    className={open.has(tool.id) ? 'catalog-card is-open' : 'catalog-card'}
                    aria-label={`${tool.title}${open.has(tool.id) ? ' (open, show it)' : ''}: ${tool.description}`}
                    onClick={() => openTool(tool.id)}
                  >
                    <Icon name={tool.icon} />
                    <span className="catalog-card-text">
                      <span className="catalog-card-title">
                        {tool.title}
                        {open.has(tool.id) && <span className="catalog-card-state">Open</span>}
                      </span>
                      <span className="catalog-card-description">{tool.description}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

/** The header button that shows and hides the launcher. */
export function LauncherButton() {
  const open = useStore(ui, (state) => state.launcherOpen)
  return (
    <Toggle
      pressed={open}
      onChange={(value) => (value ? showLauncher() : ui.set({ launcherOpen: false }))}
      description="Open a tool: the catalog of every tool"
    >
      Tools
    </Toggle>
  )
}

export function Launcher() {
  const open = useStore(ui, (state) => state.launcherOpen)

  // Escape puts it away, as it would any popover.
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') ui.set({ launcherOpen: false })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  if (!open) return null

  return (
    <section className="launcher" aria-label="Tools">
      <header className="launcher-header">
        <h2 className="launcher-title">Tools</h2>
        <span className="panel-subline">{PALETTE_SHORTCUT} finds tools and commands by name</span>
        <IconButton icon="close" label="Close (Esc)" onClick={() => ui.set({ launcherOpen: false })} />
      </header>
      <ToolCatalog />
    </section>
  )
}
