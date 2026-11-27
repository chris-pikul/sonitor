/**
 * Keeps `session.tuning` in step with what it depends on:
 *
 * - The reference pitch (A4) and the temperament come from the settings,
 *   where the user picks them.
 * - The temperament's tonic follows the selected scale. Temperaments other
 *   than equal sound purest in the key their ratios are measured from, so
 *   tuning to the scale's tonic is what makes just intonation in D sound like
 *   just intonation in D. With no scale, C is used.
 */

import { MAX_A4, MIN_A4, findTemperament, toChroma } from '../theory/index.ts'
import { session } from './session.ts'
import { settings } from './settings.ts'

/** Works out the tuning from the current settings and scale, and stores it if it changed. */
function sync(): void {
  const { tuning, scale } = session.get()
  const temperament = findTemperament(settings.get().temperament).ratios
  // A saved value outside the range (edited by hand, or from an older build) is pulled back into it.
  const a4 = Math.min(MAX_A4, Math.max(MIN_A4, settings.get().a4))
  const tonic = scale ? toChroma(scale.tonic) : 0
  // The store skips the update when nothing differs, so this cannot loop.
  if (tuning.a4 !== a4 || tuning.temperament !== temperament || tuning.tonic !== tonic) {
    session.set({ tuning: { a4, temperament, tonic } })
  }
}

/** Applies the saved temperament and follows changes from then on. Call once at startup. */
export function startTuning(): void {
  sync()
  settings.subscribe(sync)
  session.subscribe(sync)
}
