/**
 * A chord box: the usual guitar chord diagram, strings running down (lowest
 * at the left), frets across, a heavy nut at the top when the shape starts
 * at the first fret (otherwise the starting fret number at the side), dots
 * where fingers go, a bar for a barre, and o or x above open and muted
 * strings. Drawn on the 8px grid.
 */

import type { ChordShape } from '../../theory/index.ts'

/** Frets shown: a hand span plus one. */
const FRETS = 5
/** Grid units between strings and between frets. */
const STRING_GAP = 16
const FRET_GAP = 16
/** Room above the nut for the o and x marks, and at the left for the fret number. */
const TOP = 24
const LEFT = 24
const DOT = 5

export function ChordDiagram({ shape, label }: { readonly shape: ChordShape; readonly label: string }) {
  const strings = shape.frets.length
  const width = LEFT + (strings - 1) * STRING_GAP + 16
  const height = TOP + FRETS * FRET_GAP + 8
  const x = (string: number) => LEFT + string * STRING_GAP
  /** Centre of the space for a fret (fret 1 is the first space below the nut). */
  const y = (fret: number) => TOP + (fret - shape.baseFret + 0.5) * FRET_GAP

  return (
    <svg className="chord-diagram" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label}>
      {/* Frets, with a heavy nut when the shape starts at the first fret. */}
      {Array.from({ length: FRETS + 1 }, (_, index) => (
        <line
          key={`f${index}`}
          className={index === 0 && shape.baseFret === 1 ? 'diagram-nut' : 'diagram-fret'}
          x1={x(0)}
          x2={x(strings - 1)}
          y1={TOP + index * FRET_GAP}
          y2={TOP + index * FRET_GAP}
        />
      ))}
      {shape.frets.map((_, string) => (
        <line key={`s${string}`} className="diagram-string" x1={x(string)} x2={x(string)} y1={TOP} y2={TOP + FRETS * FRET_GAP} />
      ))}
      {shape.baseFret > 1 && (
        <text className="diagram-label" x={LEFT - 8} y={y(shape.baseFret) + 4} textAnchor="end">
          {shape.baseFret}
        </text>
      )}
      {shape.barre && (
        <rect
          className="diagram-dot"
          x={x(shape.barre.from) - DOT}
          y={y(shape.barre.fret) - DOT}
          width={x(shape.barre.to) - x(shape.barre.from) + 2 * DOT}
          height={2 * DOT}
        />
      )}
      {shape.frets.map((fret, string) =>
        fret === null ? (
          <text key={string} className="diagram-mark" x={x(string)} y={TOP - 8} textAnchor="middle">
            x
          </text>
        ) : fret === 0 ? (
          <circle key={string} className="diagram-open" cx={x(string)} cy={TOP - 11} r={3.5} />
        ) : (
          <circle key={string} className="diagram-dot" cx={x(string)} cy={y(fret)} r={DOT} />
        ),
      )}
    </svg>
  )
}
