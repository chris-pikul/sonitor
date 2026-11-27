/**
 * A panel in the work area: a titled frame with an optional row of controls
 * at the right of its title bar. Every work-area widget sits in one, so they
 * line up and read as parts of the same instrument. Styling is in
 * styles/panel.css.
 */

import type { ReactNode } from 'react'

interface PanelProps {
  readonly title: string
  /** Controls shown at the right of the title bar. */
  readonly controls?: ReactNode
  readonly children: ReactNode
}

export function Panel({ title, controls, children }: PanelProps) {
  return (
    <section className="panel" aria-label={title}>
      <header className="panel-header">
        <h2 className="panel-title">{title}</h2>
        {controls && <div className="panel-controls">{controls}</div>}
      </header>
      <div className="panel-body">{children}</div>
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
