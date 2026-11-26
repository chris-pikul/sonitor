/**
 * A minimal state store: a plain object, a way to change it, and a way to be
 * told when it changes. It lives outside React so that non-UI code (the audio
 * engine, MIDI input) can read and write the same state the components show.
 */

import { useSyncExternalStore } from 'react'

export interface Store<T> {
  /** The current state. Treat it as immutable. */
  get(): T
  /** Merges the given fields into the state and notifies listeners if any changed. */
  set(update: Partial<T>): void
  /** Calls `listener` after every change. Returns a function that unsubscribes. */
  subscribe(listener: () => void): () => void
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial
  const listeners = new Set<() => void>()

  return {
    get: () => state,
    set(update) {
      // Skip the notification when nothing actually changes, so setting a
      // field to the value it already has never causes a render.
      const keys = Object.keys(update) as (keyof T)[]
      if (keys.every((key) => Object.is(state[key], update[key]))) return
      state = { ...state, ...update }
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/**
 * Subscribes a component to part of a store. The selector must return the
 * same reference while that part is unchanged, so select fields directly
 * (`(state) => state.volume`) rather than building new objects or arrays.
 */
export function useStore<T, S>(store: Store<T>, selector: (state: T) => S): S {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()))
}

/**
 * Keeps a store in `localStorage` under `key`: saved values are loaded now and
 * every later change is written back. Saved fields are only accepted when the
 * store already has a field of that name and type, so stale or hand edited
 * data cannot put the store into a shape the code does not expect.
 *
 * Storage can be missing or blocked (tests, private windows); the store then
 * simply works without persistence.
 */
export function persist<T extends object>(store: Store<T>, key: string): void {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (saved && typeof saved === 'object') {
      const current = store.get() as Record<string, unknown>
      const accepted = Object.entries(saved).filter(([name, value]) => typeof value === typeof current[name])
      store.set(Object.fromEntries(accepted) as Partial<T>)
    }
    store.subscribe(() => {
      try {
        localStorage.setItem(key, JSON.stringify(store.get()))
      } catch {
        // Quota or access errors: the setting just does not survive a reload.
      }
    })
  } catch {
    // No usable storage.
  }
}
