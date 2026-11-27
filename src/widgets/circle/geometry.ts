/**
 * Drawing helpers for the circle of fifths: angles and ring-segment paths in
 * a 400 by 400 viewBox centred on (200, 200). Pure functions, no DOM.
 */

/** The drawing's centre. */
export const CENTRE = 200

/** Ring radii, outermost first: the pitch ring, major keys, minor keys, signatures, and the hub. */
export const RINGS = {
  pitchOuter: 196,
  pitchInner: 180,
  majorOuter: 176,
  majorInner: 128,
  minorInner: 88,
  signatureInner: 64,
}

/** Degrees per position: twelve positions around the circle. */
const SLICE = 30

/**
 * Angle in degrees of the middle of a position, measured clockwise from the
 * top. `rotation` is a number of positions to turn the whole circle
 * anticlockwise, which brings that position to the top.
 */
export function angleOf(position: number, rotation = 0): number {
  return (position - rotation) * SLICE
}

/** The point at `radius` from the centre, at an angle measured clockwise from the top. */
export function polar(radius: number, angle: number): { x: number; y: number } {
  const radians = ((angle - 90) * Math.PI) / 180
  return { x: CENTRE + radius * Math.cos(radians), y: CENTRE + radius * Math.sin(radians) }
}

/** SVG path of the segment of a ring between two radii, one position wide. */
export function segment(position: number, inner: number, outer: number, rotation = 0): string {
  const middle = angleOf(position, rotation)
  const start = middle - SLICE / 2
  const end = middle + SLICE / 2
  const a = polar(outer, start)
  const b = polar(outer, end)
  const c = polar(inner, end)
  const d = polar(inner, start)
  // Two arcs joined by straight edges; each arc is less than half a circle, so the large-arc flag is 0.
  return `M${a.x} ${a.y} A${outer} ${outer} 0 0 1 ${b.x} ${b.y} L${c.x} ${c.y} A${inner} ${inner} 0 0 0 ${d.x} ${d.y}Z`
}
