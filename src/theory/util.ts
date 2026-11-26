/**
 * Small helpers shared by the theory modules. Nothing here knows about music.
 */

/**
 * True modulo: the result always has the sign of `divisor`.
 * JavaScript's `%` keeps the sign of the dividend (`-1 % 12 === -1`), which is
 * wrong for anything that wraps around an octave.
 */
export function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}

/**
 * Turns a lenient parser (returns `undefined` on bad input) into a strict one
 * (throws on bad input).
 *
 * Every module exposes both flavours from one implementation:
 * - `parseX(text)` for text typed by the user, where failure is normal.
 * - `toX(text)` for literals in code and tests, where failure is a bug.
 */
export function strict<T>(parse: (text: string) => T | undefined, kind: string): (text: string) => T {
  return (text) => {
    const value = parse(text)
    if (value === undefined) throw new Error(`Invalid ${kind}: "${text}"`)
    return value
  }
}
