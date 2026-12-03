/**
 * The command palette's understanding of what was typed. Pure, so it can be
 * tested.
 *
 * Two kinds of result:
 * - Named commands (open a tool, switch workspace, fold everything) are found
 *   by `matchesQuery`: every typed word must start a word of the command's
 *   label or keywords, so "op tim" finds "Open Timing".
 * - Values are recognised by `parseIntents`: a tempo ("128", "128 bpm"), a
 *   reference pitch ("432 hz", "a4 432"), a scale ("E dorian"), or a chord
 *   ("Dm7b5"). One text can be several at once ("E" is both a key and a
 *   chord), and each becomes its own suggestion.
 */

import { MAX_A4, MAX_BPM, MIN_A4, MIN_BPM, parseChord, parseScale } from '../../theory/index.ts'
import type { Chord, Scale } from '../../theory/index.ts'

export type Intent =
  | { readonly kind: 'tempo'; readonly bpm: number }
  | { readonly kind: 'a4'; readonly hz: number }
  | { readonly kind: 'scale'; readonly scale: Scale }
  | { readonly kind: 'chord'; readonly chord: Chord }

const NUMBER = String.raw`(\d+(?:\.\d+)?)`
const TEMPO = new RegExp(String.raw`^(?:tempo\s*)?${NUMBER}\s*(?:bpm)?$`, 'i')
const PITCH = new RegExp(String.raw`^(?:a4\s*=?\s*${NUMBER}\s*(?:hz)?|${NUMBER}\s*hz)$`, 'i')

export function parseIntents(text: string): Intent[] {
  const query = text.trim()
  if (!query) return []
  const intents: Intent[] = []

  const pitch = PITCH.exec(query)
  if (pitch) {
    const hz = Number(pitch[1] ?? pitch[2])
    if (hz >= MIN_A4 && hz <= MAX_A4) intents.push({ kind: 'a4', hz })
  } else {
    const tempo = TEMPO.exec(query)
    if (tempo) {
      const bpm = Number(tempo[1])
      if (bpm >= MIN_BPM && bpm <= MAX_BPM) intents.push({ kind: 'tempo', bpm })
    }
  }

  const scale = parseScale(query)
  if (scale) intents.push({ kind: 'scale', scale })
  const chord = parseChord(query)
  if (chord) intents.push({ kind: 'chord', chord })
  return intents
}

/** Lower-case words, splitting on anything that is not a letter or digit. */
function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9#]+/)
    .filter(Boolean)
}

/**
 * Whether every word typed starts some word of the label or keywords. An
 * empty query matches everything.
 */
export function matchesQuery(query: string, label: string, keywords: readonly string[] = []): boolean {
  const wanted = words(query)
  const available = words([label, ...keywords].join(' '))
  return wanted.every((word) => available.some((candidate) => candidate.startsWith(word)))
}
