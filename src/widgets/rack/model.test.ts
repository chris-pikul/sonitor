import { describe, expect, it } from 'vitest'
import { knownIds, moveBeside, moveTo, sameIds, withId, withoutId } from './model.ts'

const known = new Set(['a', 'b', 'c', 'd'])
const text = (list: readonly string[]) => list.join(' ')

describe('rack model', () => {
  it('keeps only known ids, once each', () => {
    expect(text(knownIds(['a', 'x', 'b', 'a', 3, 'c'], known))).toBe('a b c')
    expect(knownIds('a b', known)).toEqual([])
    expect(knownIds(undefined, known)).toEqual([])
  })

  it('opens and closes', () => {
    expect(text(withId(['a', 'b'], 'c'))).toBe('a b c')
    expect(text(withId(['a', 'b'], 'a'))).toBe('a b')
    expect(text(withoutId(['a', 'b', 'c'], 'b'))).toBe('a c')
  })

  it('moves to a position', () => {
    expect(text(moveTo(['a', 'b', 'c', 'd'], 'a', 2))).toBe('b c a d')
    expect(text(moveTo(['a', 'b', 'c', 'd'], 'd', 0))).toBe('d a b c')
    expect(text(moveTo(['a', 'b', 'c'], 'b', 99))).toBe('a c b')
    expect(text(moveTo(['a', 'b', 'c'], 'b', -5))).toBe('b a c')
    expect(text(moveTo(['a', 'b'], 'x', 0))).toBe('a b')
  })

  it('moves beside another, before or after', () => {
    expect(text(moveBeside(['a', 'b', 'c', 'd'], 'a', 'c', false))).toBe('b a c d')
    expect(text(moveBeside(['a', 'b', 'c', 'd'], 'a', 'c', true))).toBe('b c a d')
    expect(text(moveBeside(['a', 'b', 'c', 'd'], 'd', 'a', false))).toBe('d a b c')
    expect(text(moveBeside(['a', 'b', 'c'], 'b', 'b', true))).toBe('a b c')
  })

  it('compares order', () => {
    expect(sameIds(['a', 'b'], ['a', 'b'])).toBe(true)
    expect(sameIds(['a', 'b'], ['b', 'a'])).toBe(false)
    expect(sameIds(['a'], ['a', 'b'])).toBe(false)
  })
})
