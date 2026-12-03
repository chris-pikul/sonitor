/**
 * Reharmonize: ideas for changing a chord of the progression, applied with
 * one click.
 *
 * Pick a chord of the progression (it shares the progression builder's
 * numerals, so it follows the key), and the suggestions from `reharmonize`
 * (theory/reharm.ts) appear grouped by kind: substitutes and colours that
 * replace it, and approach chords that go before it. Hear an idea in place
 * (with the chords around it), then Replace or Insert to write it into the
 * progression.
 */

import { useState } from 'react'
import { IconButton } from '../../components/controls.tsx'
import { Empty, Panel, Section } from '../../components/Panel.tsx'
import { auditionSequence, chordVoicing } from '../../input/audition.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import { settings } from '../../state/settings.ts'
import { chordToRoman, formatChord, formatRoman, formatScale, reharmonize } from '../../theory/index.ts'
import type { Chord, Reharm, ReharmKind } from '../../theory/index.ts'
import { openTool } from '../rack/actions.ts'
import { harmonyScale, resolveChords, storedNumerals } from '../progression/model.ts'
import './reharm.css'

const GROUPS: readonly { readonly kind: ReharmKind; readonly label: string }[] = [
  { kind: 'relative', label: 'Substitutes in the key' },
  { kind: 'tritone', label: 'Tritone substitute' },
  { kind: 'borrowed', label: 'Borrowed' },
  { kind: 'colour', label: 'Colour' },
  { kind: 'approach', label: 'Approach from before' },
]

/** Milliseconds each chord sounds when an idea is heard in place. */
const CHORD_MS = 700

/** Timers of the hearing in progress. */
let pending: ReturnType<typeof setTimeout>[] = []

/** Strums each chord in turn; a new hearing cuts off the last. */
function playInTurn(voicings: readonly number[][]): void {
  for (const handle of pending) clearTimeout(handle)
  pending = voicings.map((midis, position) => setTimeout(() => auditionSequence(midis, 15, true), position * CHORD_MS))
}

export function ReharmPanel() {
  const stored = useStore(settings, (state) => state.progression)
  const selectedScale = useStore(session, (state) => state.scale)
  const [picked, setPicked] = useState(0)
  const [size, setSize] = useState<3 | 4>(3)

  const scale = harmonyScale(selectedScale)
  const numerals = storedNumerals(stored)
  const chords = resolveChords(numerals, scale.tonic)
  const index = Math.min(picked, chords.length - 1)
  const target = chords[index]

  if (!target) {
    return (
      <Panel title="Reharmonize">
        <Empty>Reharmonize works on the progression, which is empty.</Empty>
        <div className="control-row">
          <button type="button" className="button" onClick={() => openTool('progression')}>
            Open Progression
          </button>
        </div>
      </Panel>
    )
  }

  const ideas = reharmonize(target.chord, scale, size)
  const numeral = (chord: Chord) => formatRoman(chordToRoman(chord, scale.tonic))

  /** Writes an idea into the progression. */
  const apply = (idea: Reharm) => {
    const added = idea.chords.map(numeral)
    const next =
      idea.placement === 'replace'
        ? [...numerals.slice(0, index), ...added, ...numerals.slice(index + 1)]
        : [...numerals.slice(0, index), ...added, ...numerals.slice(index)]
    settings.set({ progression: next.join(' ') })
    // Keep pointing at the same chord (now moved along by the inserted ones).
    if (idea.placement === 'before') setPicked(index + added.length)
  }

  /** Plays the idea with the chords either side of it, so it is heard in context. */
  const hear = (idea: Reharm) => {
    const before = chords[index - 1]?.chord
    const after = chords[index + 1]?.chord
    const sequence =
      idea.placement === 'replace'
        ? [before, ...idea.chords, after]
        : [before, ...idea.chords, target.chord]
    const voicings = sequence.filter((chord): chord is Chord => chord !== undefined).map(chordVoicing)
    playInTurn(voicings)
    session.set({ chord: idea.chords[0] })
  }

  return (
    <Panel title="Reharmonize">
      <div className="control-row">
        <span className="quiet">In {formatScale(scale)}. Chord to change:</span>
      </div>
      <ul className="chips" aria-label="Chord of the progression">
        {chords.map((entry, position) => (
          <li key={position}>
            <button
              type="button"
              className="chip"
              aria-pressed={position === index}
              onClick={() => setPicked(position)}
            >
              {entry.numeral} <span className="quiet">{formatChord(entry.chord)}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="control-row" role="group" aria-label="Chord size">
        <button type="button" className="button" aria-pressed={size === 3} onClick={() => setSize(3)}>
          Triads
        </button>
        <button type="button" className="button" aria-pressed={size === 4} onClick={() => setSize(4)}>
          Sevenths
        </button>
      </div>

      {GROUPS.map((group) => {
        const entries = ideas.filter((idea) => idea.kind === group.kind)
        if (entries.length === 0) return null
        return (
          <Section key={group.kind} label={group.label}>
            <ul className="reharm-list">
              {entries.map((idea) => {
                const symbols = idea.chords.map((chord) => formatChord(chord)).join(' ')
                return (
                  <li key={`${idea.placement}:${symbols}`} className="reharm-idea">
                    <div className="reharm-head">
                      <span className="reharm-chords">
                        {idea.chords.map((chord, position) => (
                          <span key={position} className="reharm-chord">
                            <span className="numeral">{numeral(chord)}</span> {formatChord(chord)}
                          </span>
                        ))}
                      </span>
                      <IconButton icon="play" label={`Hear ${symbols} in place`} onClick={() => hear(idea)} />
                      <button type="button" className="button" onClick={() => apply(idea)}>
                        {idea.placement === 'replace' ? 'Replace' : 'Insert before'}
                      </button>
                    </div>
                    <p className="reharm-reason">{idea.reason}</p>
                  </li>
                )
              })}
            </ul>
          </Section>
        )
      })}
    </Panel>
  )
}
