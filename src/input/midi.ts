/**
 * External MIDI controllers through the Web MIDI API.
 *
 * Every connected input is listened to; the `midiInput` setting decides, as
 * each message arrives, whether it is from the device the user has bound.
 * Filtering at that point means nothing has to be rewired when the choice
 * changes or a device is plugged in.
 */

import { createStore } from '../lib/store.ts'
import { ALL_MIDI_INPUTS, settings } from '../state/settings.ts'
import { noteOff, noteOn, releaseSource, setSustain } from './player.ts'

/** Source name for notes played here (see player.ts). */
const SOURCE = 'midi'

export type MidiStatus =
  | 'off' // not switched on
  | 'pending' // waiting for the browser's permission prompt
  | 'on'
  | 'denied' // the user or the browser refused access
  | 'unsupported' // this browser has no Web MIDI

export interface MidiDevice {
  readonly id: string
  readonly name: string
}

/** Connection status and the list of input devices, for the UI. */
export const midiState = createStore<{ status: MidiStatus; inputs: readonly MidiDevice[] }>({
  status: 'off',
  inputs: [],
})

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

/** What a MIDI message asks for, reduced to the cases the app acts on. */
export type MidiEvent =
  | { readonly type: 'noteOn'; readonly midi: number; readonly velocity: number }
  | { readonly type: 'noteOff'; readonly midi: number }
  | { readonly type: 'sustain'; readonly down: boolean }
  | { readonly type: 'allNotesOff' }

/** Status bytes with the channel removed. Notes are accepted on every channel. */
const NOTE_OFF = 0x80
const NOTE_ON = 0x90
const CONTROL_CHANGE = 0xb0

/** Controller numbers. */
const SUSTAIN_PEDAL = 64
const ALL_NOTES_OFF = 123

/** Highest value of a MIDI data byte. */
const MAX_VALUE = 127

/** Reads a raw MIDI message. Returns `undefined` for messages the app ignores. */
export function parseMidiMessage(data: ArrayLike<number> | null): MidiEvent | undefined {
  if (!data || data.length < 3) return undefined
  const [status, first, second] = [data[0], data[1], data[2]]

  switch (status & 0xf0) {
    case NOTE_ON:
      // By convention a note-on with velocity 0 is a note-off.
      return second > 0 ? { type: 'noteOn', midi: first, velocity: second / MAX_VALUE } : { type: 'noteOff', midi: first }
    case NOTE_OFF:
      return { type: 'noteOff', midi: first }
    case CONTROL_CHANGE:
      // A pedal is down in the upper half of its range.
      if (first === SUSTAIN_PEDAL) return { type: 'sustain', down: second >= 64 }
      if (first === ALL_NOTES_OFF) return { type: 'allNotesOff' }
      return undefined
    default:
      return undefined
  }
}

function onMessage(this: MIDIInput, event: MIDIMessageEvent): void {
  const bound = settings.get().midiInput
  if (bound !== ALL_MIDI_INPUTS && bound !== this.id) return

  const message = parseMidiMessage(event.data)
  switch (message?.type) {
    case 'noteOn':
      return noteOn(message.midi, SOURCE, message.velocity)
    case 'noteOff':
      return noteOff(message.midi, SOURCE)
    case 'sustain':
      return setSustain(message.down)
    case 'allNotesOff':
      return releaseSource(SOURCE)
  }
}

// ---------------------------------------------------------------------------
// Connection
// ---------------------------------------------------------------------------

let access: MIDIAccess | undefined

/**
 * Counts enable/disable calls. Asking for access is asynchronous, so a request
 * can finish after MIDI was switched off again (or after a newer request was
 * made); comparing against this number lets a stale request drop its result.
 */
let generation = 0

/** Attaches the message handler to every input and publishes the device list. */
function refreshInputs(): void {
  if (!access) return
  const inputs: MidiDevice[] = []
  for (const input of access.inputs.values()) {
    input.onmidimessage = onMessage
    inputs.push({ id: input.id, name: input.name ?? 'MIDI input' })
  }
  midiState.set({ inputs })
  // An unplugged device cannot send its note-offs.
  releaseSource(SOURCE)
}

/**
 * Asks the browser for MIDI access and starts listening. The browser may show
 * a permission prompt. Safe to call again once on.
 */
export async function enableMidi(): Promise<void> {
  if (!('requestMIDIAccess' in navigator)) return midiState.set({ status: 'unsupported' })
  if (access) return

  const request = ++generation
  midiState.set({ status: 'pending' })
  let granted: MIDIAccess
  try {
    granted = await navigator.requestMIDIAccess()
  } catch {
    if (request === generation) midiState.set({ status: 'denied' })
    return
  }
  if (request !== generation) return // switched off, or asked again, while waiting
  access = granted
  access.onstatechange = refreshInputs // devices plugged in or removed
  refreshInputs()
  midiState.set({ status: 'on' })
}

/** Stops listening to MIDI and releases any notes it was holding. */
export function disableMidi(): void {
  generation++
  if (access) {
    access.onstatechange = null
    for (const input of access.inputs.values()) input.onmidimessage = null
    access = undefined
  }
  setSustain(false)
  releaseSource(SOURCE)
  midiState.set({ status: 'off', inputs: [] })
}
