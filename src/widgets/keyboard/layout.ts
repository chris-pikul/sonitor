/**
 * Geometry of the on-screen keyboard: which notes fit in the space available
 * and where each key is drawn. Pure functions, no DOM.
 */

import { OCTAVE } from '../../theory/index.ts'

/** Narrowest a white key may get, in pixels, before the range is shortened instead. */
const MIN_WHITE_WIDTH = 24

/** White keys in an octave. */
const WHITES_PER_OCTAVE = 7

/** The keyboard never shows more than C1 to C8. */
const LOWEST_OCTAVE = 1
const HIGHEST_OCTAVE = 8
const MAX_OCTAVES = HIGHEST_OCTAVE - LOWEST_OCTAVE

/** Black key size as a fraction of a white key. */
const BLACK_WIDTH = 0.6
const BLACK_HEIGHT = 0.6

/** Chromas (0 is C) that are black keys. */
const BLACK_CHROMAS = [1, 3, 6, 8, 10]

export function isBlackKey(midi: number): boolean {
  return BLACK_CHROMAS.includes(midi % OCTAVE)
}

export interface KeyShape {
  readonly midi: number
  readonly black: boolean
  readonly x: number
  readonly width: number
  readonly height: number
}

/**
 * The range of notes to show: as many whole octaves as fit at a playable key
 * width, running from a C up to and including the C that closes the last
 * octave. When the full range does not fit, the range is centred on `octave`
 * (the octave the computer keyboard plays in) so the keys being typed stay
 * visible.
 */
export function keyboardRange(width: number, octave: number): { first: number; last: number } {
  const fitting = Math.floor(width / MIN_WHITE_WIDTH / WHITES_PER_OCTAVE)
  const octaves = Math.min(MAX_OCTAVES, Math.max(1, fitting))

  // Put `octave` in the middle, then keep the whole range on the keyboard.
  const centred = octave - Math.floor((octaves - 1) / 2)
  const start = Math.min(HIGHEST_OCTAVE - octaves, Math.max(LOWEST_OCTAVE, centred))

  const first = (start + 1) * OCTAVE // MIDI octaves start at -1, so C1 is 24
  return { first, last: first + octaves * OCTAVE }
}

/**
 * Lays out the keys for a keyboard `width` by `height` pixels. White keys
 * divide the width evenly; each black key is centred on the line between the
 * two white keys it sits between. White keys come first in the result so that
 * drawing in order puts the black keys on top.
 */
export function layoutKeys(width: number, height: number, octave: number): KeyShape[] {
  const { first, last } = keyboardRange(width, octave)
  const whiteCount = ((last - first) / OCTAVE) * WHITES_PER_OCTAVE + 1
  const whiteWidth = width / whiteCount
  const blackWidth = whiteWidth * BLACK_WIDTH

  const whites: KeyShape[] = []
  const blacks: KeyShape[] = []
  for (let midi = first; midi <= last; midi++) {
    // The left edge of the next white key is also the centre line of a black key.
    const edge = whites.length * whiteWidth
    if (isBlackKey(midi)) {
      blacks.push({ midi, black: true, x: edge - blackWidth / 2, width: blackWidth, height: height * BLACK_HEIGHT })
    } else {
      whites.push({ midi, black: false, x: edge, width: whiteWidth, height })
    }
  }
  return [...whites, ...blacks]
}
