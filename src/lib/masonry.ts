/**
 * Masonry placement: deals items into columns, each item going to whichever
 * column is shortest so far, in order. Pure, so it can be tested.
 */

export interface Placement {
  /** Column index, from the left. */
  readonly column: number
  /** Distance from the top of the column, in pixels. */
  readonly top: number
  /** Whether nothing is placed below it in its column. */
  readonly last: boolean
}

/**
 * Places items of the given heights into `columns` columns, separated
 * vertically by `gap` pixels. Ties go to the leftmost column, so items fill
 * left to right before they stack. Returns one placement per item, and the
 * height of each column.
 */
export function placeInColumns(heights: readonly number[], columns: number, gap: number) {
  const columnHeights: number[] = Array.from({ length: columns }, () => 0)
  const lastInColumn: number[] = Array.from({ length: columns }, () => -1)
  const placements = heights.map((height, index) => {
    const column = columnHeights.indexOf(Math.min(...columnHeights))
    const top = columnHeights[column] === 0 ? 0 : columnHeights[column] + gap
    columnHeights[column] = top + height
    lastInColumn[column] = index
    return { column, top }
  })
  return {
    placements: placements.map(
      (placement, index): Placement => ({
        ...placement,
        last: lastInColumn[placement.column] === index,
      }),
    ),
    columnHeights,
  }
}

/** How many columns of at least `minWidth` fit in `width`, with `gap` between them, never more than `items`. */
export function columnCount(width: number, minWidth: number, gap: number, items: number): number {
  const fitting = Math.floor((width + gap) / (minWidth + gap))
  return Math.max(1, Math.min(items, fitting))
}
