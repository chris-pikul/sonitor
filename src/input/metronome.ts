/**
 * The metronome: clicks in time with the app's tempo and time signature.
 *
 * Clicks are scheduled ahead on the audio clock, which keeps perfect time
 * even when the page is busy: a timer wakes every 25 ms and books any click
 * due in the next 100 ms (the usual Web Audio "lookahead" pattern). The tempo,
 * time signature and subdivision are read at every click, so changes apply
 * at once without a restart.
 *
 * The beat shown on screen is set by an ordinary timer at each click's time;
 * it can lag a frame, which the eye does not notice.
 *
 * A click falls on every count of the time signature: four quarters in 4/4,
 * six eighths in 6/8 (tempo still counts quarters). The first is accented,
 * and in compound time (6/8, 9/8, 12/8) every third count gets a lighter
 * accent, so the bar's pulse is heard.
 */

import { audioNow, scheduleClick } from '../audio/engine.ts'
import type { ClickKind } from '../audio/engine.ts'
import { createStore } from '../lib/store.ts'
import { settings } from '../state/settings.ts'
import { METERS, barBeats, beatMs, parseMeter } from '../theory/index.ts'

/** Whether it is running, and which count of the bar (from 0) and subdivision are sounding. */
export const metronomeState = createStore<{ playing: boolean; count: number; sub: number }>({
  playing: false,
  count: -1,
  sub: 0,
})

const LOOKAHEAD = 0.1
const TICK_MS = 25
/** A short gap before the first click, so it is never scheduled in the past. */
const START_DELAY = 0.05

let timer: ReturnType<typeof setInterval> | undefined
let nextTime = 0
let count = 0
let sub = 0
const visuals = new Set<ReturnType<typeof setTimeout>>()

/** Counts in a bar and the length of each, in seconds, for the current settings. */
function grid() {
  const { bpm, meter: meterText, metronomeSubdivision } = settings.get()
  const meter = parseMeter(meterText) ?? METERS[0]
  const countSeconds = (beatMs(bpm) * barBeats(meter)) / meter.count / 1000
  const subdivision = Math.max(1, Math.min(4, Math.round(metronomeSubdivision)))
  return { meter, countSeconds, subdivision }
}

function kindOf(at: number, subIndex: number, compound: boolean): ClickKind {
  if (subIndex > 0) return 'sub'
  if (at === 0 && settings.get().metronomeAccent) return 'accent'
  if (compound && at % 3 === 0 && settings.get().metronomeAccent) return 'accent'
  return 'beat'
}

function schedule(): void {
  const now = audioNow()
  while (nextTime < now + LOOKAHEAD) {
    const { meter, countSeconds, subdivision } = grid()
    if (count >= meter.count) count = 0
    const compound = meter.unit === 8 && meter.count % 3 === 0 && meter.count > 3
    scheduleClick(nextTime, kindOf(count, sub, compound))

    // Show the count when it sounds.
    const shown = { count, sub }
    const handle = setTimeout(() => {
      visuals.delete(handle)
      if (metronomeState.get().playing) metronomeState.set(shown)
    }, Math.max(0, (nextTime - now) * 1000))
    visuals.add(handle)

    nextTime += countSeconds / subdivision
    sub += 1
    if (sub >= subdivision) {
      sub = 0
      count += 1
    }
  }
}

export function startMetronome(): void {
  if (timer) return
  count = 0
  sub = 0
  nextTime = audioNow() + START_DELAY
  metronomeState.set({ playing: true, count: -1, sub: 0 })
  schedule()
  timer = setInterval(schedule, TICK_MS)
}

export function stopMetronome(): void {
  if (timer) clearInterval(timer)
  timer = undefined
  for (const handle of visuals) clearTimeout(handle)
  visuals.clear()
  metronomeState.set({ playing: false, count: -1, sub: 0 })
}

export function toggleMetronome(): void {
  if (metronomeState.get().playing) stopMetronome()
  else startMetronome()
}
