/**
 * A panel in the work area: a titled frame with an optional row of controls
 * at the right of its title bar. Every work-area widget sits in one, so they
 * line up and read as parts of the same instrument. Styling is in
 * styles/panel.css.
 *
 * Inside the rack (see ModuleContext.ts) the title bar also gets the module
 * controls: a drag handle before the title, and after the panel's own
 * controls a fold button and a menu to move or close the module. Clicking the
 * title folds it too. A folded panel keeps its body mounted but hidden, so
 * its state survives.
 */

import { useContext } from 'react'
import type { ReactNode } from 'react'
import { IconButton, Icon } from './controls.tsx'
import { Dropdown } from './dropdown.tsx'
import { Tooltip } from './floating.tsx'
import { ModuleContext } from './ModuleContext.ts'
import type { ModuleControls } from './ModuleContext.ts'

interface PanelProps {
  readonly title: string
  /** Controls shown at the right of the title bar. */
  readonly controls?: ReactNode
  readonly children: ReactNode
}

type MenuAction = 'start' | 'earlier' | 'later' | 'end' | 'close'

/** The module menu: moves, then close, each disabled where it would do nothing. */
function ModuleMenu({ module, title }: { readonly module: ModuleControls; readonly title: string }) {
  const first = module.index === 0
  const last = module.index === module.count - 1
  const items = [
    {
      label: 'Move',
      options: [
        { value: 'start' as const, label: 'To the start', disabled: first },
        { value: 'earlier' as const, label: 'Earlier', disabled: first },
        { value: 'later' as const, label: 'Later', disabled: last },
        { value: 'end' as const, label: 'To the end', disabled: last },
      ],
    },
    { options: [{ value: 'close' as const, label: 'Close', detail: 'Reopen from Tools' }] },
  ]
  const choose = (action: MenuAction) => {
    if (action === 'close') module.close()
    else if (action === 'start') module.move(0)
    else if (action === 'earlier') module.move(module.index - 1)
    else if (action === 'later') module.move(module.index + 1)
    else module.move(module.count - 1)
  }
  return (
    <Dropdown
      label="Move or close"
      items={items}
      isChecked={() => false}
      onChoose={choose}
      trigger={(open, props) => (
        <button
          type="button"
          className="button icon-button"
          aria-label={`${title}: move or close`}
          data-open={open}
          {...props}
        >
          <Icon name="more" />
        </button>
      )}
    />
  )
}

export function Panel({ title, controls, children }: PanelProps) {
  const module = useContext(ModuleContext)
  const collapsed = module?.collapsed ?? false

  return (
    <section className={collapsed ? 'panel is-collapsed' : 'panel'} aria-label={title}>
      <header className="panel-header">
        {module && (
          <Tooltip label="Drag to move">
            <span
              className="panel-drag"
              draggable
              aria-hidden="true"
              onDragStart={module.onDragStart}
              onDragEnd={module.onDragEnd}
            >
              <Icon name="drag" />
            </span>
          </Tooltip>
        )}
        <h2 className="panel-title">
          {module ? (
            <button
              type="button"
              className="panel-title-button"
              aria-expanded={!collapsed}
              onClick={() => module.setCollapsed(!collapsed)}
            >
              {title}
            </button>
          ) : (
            title
          )}
        </h2>
        {(controls || module) && (
          <div className="panel-controls">
            {controls}
            {module && (
              <div className="panel-module-controls">
                {/* Chevron down to unfold, up to fold (the icons are named for the bottom-docked instruments). */}
                <IconButton
                  icon={collapsed ? 'collapse' : 'expand'}
                  label={collapsed ? `Unfold ${title}` : `Fold ${title}`}
                  onClick={() => module.setCollapsed(!collapsed)}
                />
                <ModuleMenu module={module} title={title} />
              </div>
            )}
          </div>
        )}
      </header>
      <div className="panel-body" hidden={collapsed}>
        {children}
      </div>
    </section>
  )
}

/** What a panel shows when it has nothing to work with yet. */
export function Empty({ children }: { readonly children: ReactNode }) {
  return <p className="panel-empty">{children}</p>
}

/**
 * A captioned block inside a panel: a tiny caption, like a panel group's,
 * above its content.
 */
export function Section({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="panel-section">
      <h3 className="panel-section-label">{label}</h3>
      {children}
    </div>
  )
}
