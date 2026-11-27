/**
 * Geometry of the guitar neck: where each string, fret, and playable spot is
 * drawn. Pure functions, no DOM.
 *
 * The neck is drawn the way a player looking down at it sees it in a chord
 * chart turned sideways: the headstock end on the left, the lowest string at
 * the bottom. A narrow column left of the nut holds the open strings.
 */

/** Width of the open-string column, left of the nut. */
const OPEN_WIDTH = 32

/** Narrowest a fret may get, in pixels, before fewer frets are shown instead. */
const MIN_FRET_WIDTH = 32

/** Fewest and most frets shown. */
const MIN_FRETS = 5
const MAX_FRETS = 24

/** Distance between strings, on the 8px grid. */
export const STRING_SPACING = 24

/** Height of the strip under the strings that carries the fret numbers. */
const NUMBER_STRIP = 16

/** Frets marked with a dot on most guitars; the octave frets get two. */
export const MARKED_FRETS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24]
export const DOUBLE_MARKED_FRETS = [12, 24]

/** One place a note can be played: a string at a fret. */
export interface FretSpot {
  readonly midi: number
  /** String index, 0 for the lowest. */
  readonly string: number
  /** Fret number, 0 for the open string. */
  readonly fret: number
  /** The rectangle that responds to the pointer. */
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  /** Where a note marker is centred. */
  readonly cx: number
  readonly cy: number
}

export interface FretboardLayout {
  readonly width: number
  readonly height: number
  /** Number of frets shown, after the open column. */
  readonly frets: number
  /** x of the nut, and of each fret wire after it (index 1 is the first fret). */
  readonly fretXs: readonly number[]
  /** y of each string, lowest string first. */
  readonly stringYs: readonly number[]
  /** Bottom of the strings: where the fret number strip begins. */
  readonly boardBottom: number
  readonly spots: readonly FretSpot[]
}

/** Height of the neck drawing for a number of strings. */
export function fretboardHeight(strings: number): number {
  return strings * STRING_SPACING + NUMBER_STRIP
}

/**
 * Lays out a neck `width` pixels wide for strings whose open notes are
 * `openMidis` (lowest first). Frets are evenly spaced rather than shrinking
 * up the neck as on a real guitar, so every position is equally easy to read
 * and hit. As many frets are shown as fit, between `MIN_FRETS` and `MAX_FRETS`.
 */
export function layoutFretboard(width: number, openMidis: readonly number[]): FretboardLayout {
  const strings = openMidis.length
  const fitting = Math.floor((width - OPEN_WIDTH) / MIN_FRET_WIDTH)
  const frets = Math.min(MAX_FRETS, Math.max(MIN_FRETS, fitting))
  // Before the neck has been measured its width is 0; keep sizes from going negative.
  const fretWidth = Math.max(0, (width - OPEN_WIDTH) / frets)

  const fretXs = Array.from({ length: frets + 1 }, (_, fret) => OPEN_WIDTH + fret * fretWidth)
  const boardBottom = strings * STRING_SPACING
  // The lowest string is at the bottom, so string 0 has the largest y.
  const stringYs = openMidis.map((_, string) => boardBottom - (string + 0.5) * STRING_SPACING)

  const spots: FretSpot[] = []
  openMidis.forEach((open, string) => {
    for (let fret = 0; fret <= frets; fret++) {
      const x = fret === 0 ? 0 : fretXs[fret - 1]
      const spotWidth = fret === 0 ? OPEN_WIDTH : fretWidth
      spots.push({
        midi: open + fret,
        string,
        fret,
        x,
        y: stringYs[string] - STRING_SPACING / 2,
        width: spotWidth,
        height: STRING_SPACING,
        cx: x + spotWidth / 2,
        cy: stringYs[string],
      })
    }
  })

  return { width, height: fretboardHeight(strings), frets, fretXs, stringYs, boardBottom, spots }
}
