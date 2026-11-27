/**
 * The work area's module layout. Modules are dealt into as many columns as
 * fit (each at least `MIN_COLUMN_WIDTH` wide, never more columns than
 * modules), each module going under the shortest column so far, so modules of
 * different heights pack without gaps. Columns share the width equally, so
 * when a collapsible part of the app (the chord dock, the instruments) folds
 * away, the modules widen, gain a column, or lengthen to fill the space.
 *
 * Modules are divided by the heavy module rule: a full-height rule between
 * columns and a rule under each module except the last in its column, which
 * runs on to the bottom of the area. Modules are positioned in place rather
 * than moved between column elements, so moving one to another column never
 * remounts it or loses its state.
 *
 * Children must have keys. Styling is in styles/panel.css.
 */

import { Children, isValidElement, useLayoutEffect, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { columnCount, placeInColumns } from '../lib/masonry.ts'
import { useSize } from '../lib/useSize.ts'

/** Narrowest a column may be, in pixels (60 grid units). */
const MIN_COLUMN_WIDTH = 480

/** Width of the rule between modules, in pixels. Matches --stroke-module in tokens.css. */
const RULE = 4

/** Height changes smaller than this are ignored, so sub-pixel rounding cannot set off endless re-layouts. */
const TOLERANCE = 1

export function Masonry({ children }: { readonly children: ReactNode }) {
  const [ref, size] = useSize<HTMLDivElement>()
  const items = Children.toArray(children).filter(isValidElement) as ReactElement[]
  const keys = items.map((item) => String(item.key))

  /** Each module's natural height, by key, as last measured. */
  const [heights, setHeights] = useState<Record<string, number>>({})
  const elements = useRef(new Map<string, HTMLElement>())

  // Measure every module now, before the browser paints, and again whenever
  // one changes size (its content changed, or its column width did).
  useLayoutEffect(() => {
    const measure = () => {
      setHeights((previous) => {
        let changed = false
        const next: Record<string, number> = {}
        for (const [key, element] of elements.current) {
          next[key] = element.offsetHeight
          if (Math.abs((previous[key] ?? -1) - next[key]) > TOLERANCE) changed = true
        }
        return changed || Object.keys(previous).length !== Object.keys(next).length ? next : previous
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    for (const element of elements.current.values()) observer.observe(element)
    return () => observer.disconnect()
  }, [keys.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps

  const columns = columnCount(size.width, MIN_COLUMN_WIDTH, RULE, items.length)
  const columnWidth = (size.width - RULE * (columns - 1)) / columns
  const { placements, columnHeights } = placeInColumns(
    keys.map((key) => heights[key] ?? 0),
    columns,
    RULE,
  )
  const left = (column: number) => column * (columnWidth + RULE)

  return (
    <div className="masonry" ref={ref} style={{ height: Math.max(...columnHeights, 0) }}>
      {/* Full-height rules between columns. */}
      {Array.from({ length: columns - 1 }, (_, index) => (
        <div key={`rule${index}`} className="masonry-rule" style={{ left: left(index + 1) - RULE, width: RULE }} />
      ))}
      {items.map((item, index) => {
        const key = keys[index]
        const { column, top, last } = placements[index]
        return (
          <div
            key={key}
            className="masonry-item"
            data-last={last}
            ref={(element) => {
              if (element) elements.current.set(key, element)
              else elements.current.delete(key)
            }}
            style={{ left: left(column), top, width: columnWidth }}
          >
            {item}
          </div>
        )
      })}
    </div>
  )
}
