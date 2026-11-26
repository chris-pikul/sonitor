/**
 * Keeps `session.tuning` in step with what it depends on:
 *
 * - The temperament comes from the settings, where the user picks it.
 * - The temperament's tonic follows the selected scale. Temperaments other
 *   than equal sound purest in the key their ratios are measured from, so
 *   tuning to the scale's tonic is what makes just intonation in D sound like
 *   just intonation in D. With no scale, C is used.
 *
 * The reference pitch (A4) is left as it is.
 */

import { findTemperament, toChroma } from '../theory/index.ts'
import { session } from './session.ts'
import { settings } from './settings.ts'

/** Works out the tuning from the current settings and scale, and stores it if it changed. */
function sync(): void {
  const { tuning, scale } = session.get()
  const temperament = findTemperament(settings.get().temperament).ratios
  const tonic = scale ? toChroma(scale.tonic) : 0
  // The store skips the update when nothing differs, so this cannot loop.
  if (tuning.temperament !== temperament || tuning.tonic !== tonic) {
    session.set({ tuning: { ...tuning, temperament, tonic } })
  }
}

/** Applies the saved temperament and follows changes from then on. Call once at startup. */
export function startTuning(): void {
  sync()
  settings.subscribe(sync)
  session.subscribe(sync)
}
