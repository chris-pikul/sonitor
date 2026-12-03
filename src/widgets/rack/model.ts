/**
 * The rack's list operations: the rack is an ordered list of tool ids, and
 * every change to it (open, close, move, drop) is one of these pure
 * functions, so they can be tested without a DOM.
 */

/** The ids that name known tools, in order, without repeats. Anything else saved is dropped. */
export function knownIds(ids: unknown, known: ReadonlySet<string>): string[] {
  if (!Array.isArray(ids)) return []
  const seen = new Set<string>()
  return ids.filter((id): id is string => {
    if (typeof id !== 'string' || !known.has(id) || seen.has(id)) return false
    seen.add(id)
    return true
  })
}

/** Adds an id at the end, unless it is already there. */
export function withId(list: readonly string[], id: string): string[] {
  return list.includes(id) ? [...list] : [...list, id]
}

/** Removes an id. */
export function withoutId(list: readonly string[], id: string): string[] {
  return list.filter((other) => other !== id)
}

/** Moves an id to a position (counted in the list without it), clamped to the ends. */
export function moveTo(list: readonly string[], id: string, index: number): string[] {
  if (!list.includes(id)) return [...list]
  const rest = withoutId(list, id)
  const at = Math.max(0, Math.min(rest.length, index))
  return [...rest.slice(0, at), id, ...rest.slice(at)]
}

/** Moves an id to just before or after another, as a drag and drop does. */
export function moveBeside(list: readonly string[], id: string, target: string, after: boolean): string[] {
  if (id === target || !list.includes(id) || !list.includes(target)) return [...list]
  const rest = withoutId(list, id)
  return moveTo(list, id, rest.indexOf(target) + (after ? 1 : 0))
}

/** Whether two lists hold the same ids in the same order. */
export function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index])
}
