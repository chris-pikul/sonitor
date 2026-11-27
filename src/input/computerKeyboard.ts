/**
 * Playing notes from the computer keyboard, laid out the way Ableton Live
 * does it: the home row is the white keys starting on C, the row above holds
 * the black keys, Z/X move down and up an octave, and C/V lower and raise the
 * velocity.
 *
 *    W E   T Y U   O P
 *   A S D F G H J K L ; '
 *   C D E F G A B C D E F
 */

import { MAX_OCTAVE, MIN_OCTAVE, settings } from '../state/settings.ts'
import { OCTAVE } from '../theory/index.ts'
import { noteOff, noteOn, releaseSource } from './player.ts'

/** Source name for notes played here (see player.ts). */
const SOURCE = 'keys'

/**
 * The keys that play notes, in semitone order from C: index 0 is C, 1 is C#.
 * Each entry is the physical key (`KeyboardEvent.code`, which does not change
 * with the keyboard layout) and the character printed on it on a US layout,
 * which is shown on the on-screen keys.
 */
const NOTE_KEYS: readonly (readonly [code: string, label: string])[] = [
  ['KeyA', 'A'],
  ['KeyW', 'W'],
  ['KeyS', 'S'],
  ['KeyE', 'E'],
  ['KeyD', 'D'],
  ['KeyF', 'F'],
  ['KeyT', 'T'],
  ['KeyG', 'G'],
  ['KeyY', 'Y'],
  ['KeyH', 'H'],
  ['KeyU', 'U'],
  ['KeyJ', 'J'],
  ['KeyK', 'K'],
  ['KeyO', 'O'],
  ['KeyL', 'L'],
  ['KeyP', 'P'],
  ['Semicolon', ';'],
  ['Quote', "'"],
]

/** Semitones above the octave's C for each note key. */
const SEMITONES = new Map(NOTE_KEYS.map(([code], semitone) => [code, semitone]))

/** How far C and V move the velocity (Ableton uses steps of 20 out of 127). */
const VELOCITY_STEP = 20 / 127
const MIN_VELOCITY = VELOCITY_STEP

/** MIDI number of the C that starts an octave: C3 is 48. */
function octaveStart(octave: number): number {
  return (octave + 1) * OCTAVE
}

/** The MIDI note a key plays in the given octave, or `undefined` if it is not a note key. */
export function codeToMidi(code: string, octave: number): number | undefined {
  const semitone = SEMITONES.get(code)
  return semitone === undefined ? undefined : octaveStart(octave) + semitone
}

/** The label of the computer key that plays a MIDI note in the given octave, if any. */
export function midiToKeyLabel(midi: number, octave: number): string | undefined {
  return NOTE_KEYS[midi - octaveStart(octave)]?.[1]
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** The setting change a control key makes, or `undefined` if it is not a control key. */
export function controlKey(code: string, octave: number, velocity: number) {
  switch (code) {
    case 'KeyZ':
      return { octave: clamp(octave - 1, MIN_OCTAVE, MAX_OCTAVE) }
    case 'KeyX':
      return { octave: clamp(octave + 1, MIN_OCTAVE, MAX_OCTAVE) }
    case 'KeyC':
      return { velocity: clamp(velocity - VELOCITY_STEP, MIN_VELOCITY, 1) }
    case 'KeyV':
      return { velocity: clamp(velocity + VELOCITY_STEP, MIN_VELOCITY, 1) }
    default:
      return undefined
  }
}

/** Input types where typing a letter does nothing, so notes can still be played. */
const NON_TEXT_INPUTS = ['range', 'checkbox', 'radio', 'button']

/** True when the key press belongs to a control the user is typing into. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  // An open drop-down list uses letters to jump to an option.
  if (target.closest('[role="listbox"]')) return true
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUTS.includes(target.type)
  return target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target.isContentEditable
}

/**
 * Starts listening to the computer keyboard. Returns a function that stops
 * listening and releases anything still held.
 */
export function attachComputerKeyboard(): () => void {
  /**
   * The note each held key started. Looked up on release instead of being
   * recomputed, because the octave may have changed while the key was down.
   */
  const down = new Map<string, number>()

  const onKeyDown = (event: KeyboardEvent) => {
    // Leave shortcuts (Cmd+S, Ctrl+W) and text entry alone. `repeat` is the
    // operating system's auto-repeat while a key is held.
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return
    const { octave, velocity } = settings.get()

    const midi = codeToMidi(event.code, octave)
    if (midi !== undefined) {
      event.preventDefault() // stops Firefox opening quick find on '
      down.set(event.code, midi)
      noteOn(midi, SOURCE)
      return
    }

    const change = controlKey(event.code, octave, velocity)
    if (change) settings.set(change)
  }

  const onKeyUp = (event: KeyboardEvent) => {
    const midi = down.get(event.code)
    if (midi === undefined) return
    down.delete(event.code)
    noteOff(midi, SOURCE)
  }

  // When the window loses focus the key-up events go elsewhere, which would
  // leave notes stuck on.
  const releaseAll = () => {
    down.clear()
    releaseSource(SOURCE)
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', releaseAll)
  return () => {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('blur', releaseAll)
    releaseAll()
  }
}
