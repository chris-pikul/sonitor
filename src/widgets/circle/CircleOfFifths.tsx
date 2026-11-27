/**
 * The circle of fifths, as a working tool rather than a poster.
 *
 * Rings, outside in:
 * - Pitch ring: the twelve notes, marking the selected scale's notes, the
 *   notes being played, and the marked chord's notes. A seven-note key shows
 *   as an unbroken run of seven, which is the circle's whole point.
 * - Major keys, with both names on the three enharmonic positions.
 * - Relative minor keys.
 * - Key signatures.
 * - The hub: the selected scale, its signature written out, and its relatives.
 *
 * The selected scale's seven chords carry their roman numerals, measured from
 * the scale's own tonic: IV I V over ii vi iii with vii° beside them in C
 * major, i IV bVII over ii v vi° and bIII in D dorian. The tonic chord's wedge
 * is lit. Clicking a key makes it the working scale and plays its chord. The
 * circle can turn so the selected key sits at the top.
 */

import { useState } from 'react'
import { Toggle } from '../../components/controls.tsx'
import { Panel } from '../../components/Panel.tsx'
import { auditionChord } from '../../input/audition.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import {
  MAJOR,
  MINOR,
  OCTAVE,
  chordNotes,
  chordToRoman,
  circleOfFifths,
  findChordType,
  formatKeySignature,
  formatNote,
  formatRoman,
  formatScale,
  keySignature,
  keySignatureNotes,
  scaleNotes,
  toChroma,
} from '../../theory/index.ts'
import type { CircleKey, Note, Scale } from '../../theory/index.ts'
import { CENTRE, RINGS, angleOf, polar, segment } from './geometry.ts'
import './circle.css'

/** The twelve positions, each holding one or two spellings of a key (see `circleOfFifths`). */
const CIRCLE = circleOfFifths()

/** Wraps a position into 0 to 11. */
function wrap(position: number): number {
  return ((position % OCTAVE) + OCTAVE) % OCTAVE
}

/** The scales whose key signature this circle can show: the major scale's modes. */
const DIATONIC = 'Diatonic modes'

/** Major and minor chord types, for auditioning a clicked key's tonic chord. */
const MAJOR_TRIAD = findChordType('')!
const MINOR_TRIAD = findChordType('m')!
const DIMINISHED_TRIAD = findChordType('dim')!

/**
 * Where the selected scale sits on the circle: the position of its key
 * signature. Only the major scale and its modes have one.
 */
function placeScale(scale: Scale | undefined) {
  if (!scale || scale.type.family !== DIATONIC) return undefined
  const signature = keySignature(scale)
  return { signature, position: wrap(signature) }
}

/**
 * The seven chords of a key signature sit in a fixed shape around its home
 * position: three majors on the outer ring (one step anticlockwise, home, one
 * step clockwise), the three minors beneath them, and the diminished chord
 * one step further round on the minor ring. In C: F C G over Dm Am Em, then
 * B diminished beside Em. Offsets are in positions, clockwise positive.
 */
const DIATONIC_SHAPE: readonly { ring: 'major' | 'minor'; offset: number; diminished?: boolean }[] = [
  { ring: 'major', offset: -1 },
  { ring: 'major', offset: 0 },
  { ring: 'major', offset: 1 },
  { ring: 'minor', offset: -1 },
  { ring: 'minor', offset: 0 },
  { ring: 'minor', offset: 1 },
  { ring: 'minor', offset: 2, diminished: true },
]

/** Names on a wedge: one spelling, or two for the enharmonic positions ("F#/Gb"). */
function wedgeName(keys: readonly CircleKey[], ring: 'major' | 'minor'): string {
  const name = (key: CircleKey) => formatNote(ring === 'major' ? key.major.tonic : key.minor.tonic)
  return keys.map(name).join('/') + (ring === 'minor' ? 'm' : '')
}

/** Signature labels for a position: "2#" or "3b", one per spelling (two on the enharmonic positions). */
function signatureLabels(keys: readonly CircleKey[]): string[] {
  return keys.map(({ signature }) => (signature === 0 ? '0' : `${Math.abs(signature)}${signature > 0 ? '#' : 'b'}`))
}

/** Vertical gap between the two stacked lines of a label, in drawing units. */
const LINE_GAP = 9

export function CircleOfFifths() {
  const scale = useStore(session, (state) => state.scale)
  const held = useStore(session, (state) => state.held)
  const chord = useStore(session, (state) => state.chord)
  const [follow, setFollow] = useState(false)

  const placed = placeScale(scale)
  const home = placed?.position
  const rotation = follow && home !== undefined ? home : 0

  // Pitch ring contents, by chroma.
  const inScale = new Set(scale ? scaleNotes(scale).map(toChroma) : [])
  const tonic = scale && toChroma(scale.tonic)
  const sounding = new Set(held.map((midi) => midi % OCTAVE))
  const chordTones = new Set(chord ? chordNotes(chord).map(toChroma) : [])

  /**
   * The chord a wedge stands for in the selected scale, if it is one of its
   * seven, and that chord's roman numeral measured from the scale's own tonic.
   * So the same wedges read I IV V in C major but i IV bVII in D dorian.
   */
  const diatonicAt = (ring: 'major' | 'minor', position: number, root: Note) => {
    if (home === undefined || !scale) return undefined
    const place = DIATONIC_SHAPE.find((p) => p.ring === ring && wrap(home + p.offset) === position)
    if (!place) return undefined
    const type = place.diminished ? DIMINISHED_TRIAD : ring === 'major' ? MAJOR_TRIAD : MINOR_TRIAD
    const chord = { root, type }
    return {
      numeral: formatRoman(chordToRoman(chord, scale.tonic)),
      isTonic: toChroma(root) === tonic,
      // The minor ring names a minor chord; on the key's diminished chord, say so instead.
      name: place.diminished ? `${formatNote(root)}°` : undefined,
    }
  }

  /** Makes a key the working scale and plays its tonic chord. */
  const choose = (tonicNote: Note, ring: 'major' | 'minor') => {
    session.set({ scale: { tonic: tonicNote, type: ring === 'major' ? MAJOR : MINOR } })
    auditionChord({ root: tonicNote, type: ring === 'major' ? MAJOR_TRIAD : MINOR_TRIAD })
  }

  const renderWedge = (keys: readonly CircleKey[], position: number, ring: 'major' | 'minor') => {
    const [inner, outer] =
      ring === 'major' ? [RINGS.majorInner, RINGS.majorOuter] : [RINGS.minorInner, RINGS.majorInner]
    // The sharp spelling is listed first; choosing an enharmonic position picks the one with fewer accidentals.
    const key = keys.reduce((best, candidate) =>
      Math.abs(candidate.signature) < Math.abs(best.signature) ? candidate : best,
    )
    const tonicNote = ring === 'major' ? key.major.tonic : key.minor.tonic
    const diatonic = diatonicAt(ring, position, tonicNote)
    // The wedge of the scale's own tonic chord: the key itself for major and minor, the mode's home chord otherwise.
    const selected = diatonic?.isTonic ?? false

    const classes = ['wedge', ring]
    if (diatonic) classes.push('is-diatonic')
    if (home === position) classes.push('is-home')
    if (selected) classes.push('is-selected')

    const label = `${formatNote(tonicNote)} ${ring}, ${formatKeySignature(key.signature)}`
    const angle = angleOf(position, rotation)
    // Name and numeral are stacked one above the other around the wedge's
    // centre. Stacking vertically, not along the radius, keeps them apart at
    // every angle, since the text itself is always horizontal.
    const centre = polar((inner + outer) / 2, angle)
    const nameAt = { x: centre.x, y: diatonic ? centre.y - LINE_GAP / 2 : centre.y }
    const numeralPoint = { x: centre.x, y: centre.y + LINE_GAP / 2 + 1 }

    return (
      <g
        key={`${ring}${position}`}
        className={classes.join(' ')}
        role="button"
        tabIndex={0}
        aria-label={label}
        aria-pressed={selected}
        onClick={() => choose(tonicNote, ring)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            choose(tonicNote, ring)
          }
        }}
      >
        <path className="wedge-shape" d={segment(position, inner, outer, rotation)} />
        <text className="wedge-name" x={nameAt.x} y={nameAt.y}>
          {diatonic?.name ?? wedgeName(keys, ring)}
        </text>
        {diatonic && (
          <text className="wedge-numeral" x={numeralPoint.x} y={numeralPoint.y}>
            {diatonic.numeral}
          </text>
        )}
      </g>
    )
  }

  const renderPitch = (position: number) => {
    // The note at a position is the major key's tonic there; its chroma is what the markers compare.
    const chroma = toChroma(CIRCLE[position][0].major.tonic)
    const centre = polar((RINGS.pitchInner + RINGS.pitchOuter) / 2, angleOf(position, rotation))
    const classes = ['pitch']
    if (inScale.has(chroma)) classes.push('is-scale')
    if (chroma === tonic) classes.push('is-tonic')
    if (chordTones.has(chroma)) classes.push('is-chord')
    if (sounding.has(chroma)) classes.push('is-sounding')
    const size = 10
    return (
      <rect
        key={position}
        className={classes.join(' ')}
        x={centre.x - size / 2}
        y={centre.y - size / 2}
        width={size}
        height={size}
        // Squares stay upright as the circle turns, like the tonic marker on the keys.
      />
    )
  }

  const signatureNotes = placed ? keySignatureNotes(placed.signature) : []

  return (
    <Panel
      title="Circle of fifths"
      controls={
        <Toggle pressed={follow} onChange={setFollow} description="Turn the circle so the selected key is at the top">
          Follow key
        </Toggle>
      }
    >
      <div className="circle">
        <svg viewBox="0 0 400 400" role="group" aria-label="Circle of fifths">
          {/* The run of the scale's notes around the pitch ring is drawn first, under the markers. */}
          <circle className="pitch-track" cx={CENTRE} cy={CENTRE} r={(RINGS.pitchInner + RINGS.pitchOuter) / 2} />
          {CIRCLE.map((_, position) => renderPitch(position))}

          {CIRCLE.map((keys, position) => renderWedge(keys, position, 'major'))}
          {CIRCLE.map((keys, position) => renderWedge(keys, position, 'minor'))}

          {CIRCLE.map((keys, position) => {
            const at = polar((RINGS.signatureInner + RINGS.minorInner) / 2, angleOf(position, rotation))
            return (
              <text key={position} className={home === position ? 'signature is-home' : 'signature'} x={at.x} y={at.y}>
                {/* Two spellings go on two short lines, which fit the narrow ring where "5#/7b" would not. */}
                {signatureLabels(keys).map((label, line, labels) => (
                  <tspan key={line} x={at.x} dy={line === 0 ? (-(labels.length - 1) * LINE_GAP) / 2 : LINE_GAP}>
                    {label}
                  </tspan>
                ))}
              </text>
            )
          })}
          <circle className="signature-ring" cx={CENTRE} cy={CENTRE} r={RINGS.minorInner} />
          <circle className="hub" cx={CENTRE} cy={CENTRE} r={RINGS.signatureInner} />

          {/* The hub: what is selected, and its signature spelled out. */}
          {scale ? (
            <>
              <text className="hub-name" x={CENTRE} y={CENTRE - 10}>
                {formatScale(scale)}
              </text>
              <text className="hub-detail" x={CENTRE} y={CENTRE + 8}>
                {placed ? formatKeySignature(placed.signature) : 'not a key signature scale'}
              </text>
              {signatureNotes.length > 0 && (
                <text className="hub-detail" x={CENTRE} y={CENTRE + 22}>
                  {signatureNotes.map((note) => formatNote(note)).join(' ')}
                </text>
              )}
            </>
          ) : (
            <text className="hub-detail" x={CENTRE} y={CENTRE + 4}>
              Choose a key
            </text>
          )}
        </svg>

        <ul className="circle-legend" aria-label="Pitch ring key">
          <li>
            <span className="legend-mark is-scale" /> in the scale
          </li>
          <li>
            <span className="legend-mark is-tonic" /> tonic
          </li>
          <li>
            <span className="legend-mark is-sounding" /> playing
          </li>
          <li>
            <span className="legend-mark is-chord" /> marked chord
          </li>
        </ul>
      </div>
    </Panel>
  )
}
