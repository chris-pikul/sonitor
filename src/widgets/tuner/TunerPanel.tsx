/**
 * The tuner: listens to the microphone and shows the nearest note and how
 * far off it is, in the app's tuning (reference pitch and temperament), so it
 * can tune an instrument to a just or Pythagorean scale as well as to equal
 * temperament.
 *
 * The microphone only opens when asked, and closes when the tool is stopped
 * or closed. Each animation frame the latest samples go through
 * `detectPitch` (audio/pitch.ts); a short median smooths the reading so the
 * needle settles. Within five cents counts as in tune.
 */

import { useEffect, useRef, useState } from 'react'
import { IconButton } from '../../components/controls.tsx'
import { Panel } from '../../components/Panel.tsx'
import { closeMicrophone, openMicrophone } from '../../audio/engine.ts'
import { detectPitch } from '../../audio/pitch.ts'
import { audition } from '../../input/audition.ts'
import { useStore } from '../../lib/store.ts'
import { session } from '../../state/session.ts'
import { formatNote, formatNumber, midiToFrequency, nearestNote, spellInScale } from '../../theory/index.ts'
import './tuner.css'

/** Within this many cents the note shows as in tune. */
const IN_TUNE = 5
/** Readings kept for the median. */
const SMOOTHING = 5
/** How long a note is kept on screen after the sound stops, in milliseconds. */
const HOLD_MS = 1500

type Status = 'off' | 'starting' | 'listening' | 'denied' | 'unavailable'

interface Reading {
  readonly frequency: number
  readonly at: number
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

/** The needle and its scale, from -50 to +50 cents. */
function Meter({ cents }: { readonly cents: number | undefined }) {
  const width = 320
  const height = 64
  const x = (value: number) => width / 2 + (Math.max(-50, Math.min(50, value)) / 50) * (width / 2 - 8)
  const inTune = cents !== undefined && Math.abs(cents) <= IN_TUNE
  return (
    <svg className="tuner-meter" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={cents === undefined ? 'No note' : `${formatNumber(cents, 0)} cents`}>
      <rect className="tuner-zone" x={x(-IN_TUNE)} y={8} width={x(IN_TUNE) - x(-IN_TUNE)} height={40} />
      {[-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50].map((tick) => (
        <line
          key={tick}
          className={tick === 0 ? 'tuner-tick is-centre' : 'tuner-tick'}
          x1={x(tick)}
          x2={x(tick)}
          y1={tick % 50 === 0 ? 8 : 16}
          y2={48}
        />
      ))}
      <text className="tuner-scale" x={x(-50)} y={62} textAnchor="start">-50</text>
      <text className="tuner-scale" x={x(0)} y={62} textAnchor="middle">0</text>
      <text className="tuner-scale" x={x(50)} y={62} textAnchor="end">+50</text>
      {cents !== undefined && (
        <line className={inTune ? 'tuner-needle is-in-tune' : 'tuner-needle'} x1={x(cents)} x2={x(cents)} y1={4} y2={52} />
      )}
    </svg>
  )
}

export function TunerPanel() {
  const tuning = useStore(session, (state) => state.tuning)
  const scale = useStore(session, (state) => state.scale)
  const [status, setStatus] = useState<Status>('off')
  const [reading, setReading] = useState<Reading | undefined>(undefined)
  const [now, setNow] = useState(0)
  const stopRef = useRef<(() => void) | undefined>(undefined)

  const stop = () => {
    stopRef.current?.()
    stopRef.current = undefined
    setStatus('off')
    setReading(undefined)
  }

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unavailable')
      return
    }
    setStatus('starting')
    try {
      const { analyser, sampleRate } = await openMicrophone()
      const samples = new Float32Array(analyser.fftSize)
      const recent: number[] = []
      let frame = 0
      let skip = false
      const loop = () => {
        frame = requestAnimationFrame(loop)
        // Every other frame is plenty for a tuner, and halves the work.
        skip = !skip
        if (skip) return
        analyser.getFloatTimeDomainData(samples)
        const pitch = detectPitch(samples, sampleRate)
        const time = performance.now()
        setNow(time)
        if (!pitch || pitch.clarity < 0.85) return
        recent.push(pitch.frequency)
        if (recent.length > SMOOTHING) recent.shift()
        setReading({ frequency: median(recent), at: time })
      }
      loop()
      stopRef.current = () => {
        cancelAnimationFrame(frame)
        closeMicrophone()
      }
      setStatus('listening')
    } catch {
      setStatus('denied')
    }
  }

  // Closing the tool closes the microphone.
  useEffect(() => () => stopRef.current?.(), [])

  const fresh = reading && now - reading.at < HOLD_MS ? reading : undefined
  const found = fresh && nearestNote(fresh.frequency, tuning)
  const name = found && formatNote(spellInScale(found.midi, scale))
  const inTune = found && Math.abs(found.cents) <= IN_TUNE

  const message: Record<Status, string> = {
    off: 'Start the tuner to listen through the microphone. Nothing is recorded or sent anywhere.',
    starting: 'Waiting for the microphone…',
    listening: fresh ? '' : 'Listening. Play a single note.',
    denied: 'The microphone was blocked. Allow it for this site in the browser, then start again.',
    unavailable: 'This browser cannot use a microphone here.',
  }

  return (
    <Panel
      title="Tuner"
      controls={
        <IconButton
          icon={status === 'listening' ? 'micOff' : 'toolTuner'}
          label={status === 'listening' ? 'Stop listening' : 'Start listening'}
          pressed={status === 'listening'}
          onClick={() => (status === 'listening' ? stop() : void start())}
        />
      }
    >
      <div className={inTune ? 'tuner-readout is-in-tune' : 'tuner-readout'} aria-live="polite">
        <span className="tuner-note">{name ?? '--'}</span>
        <span className="tuner-cents">
          {found ? `${found.cents > 0 ? '+' : ''}${formatNumber(found.cents, 0)} cents` : ''}
        </span>
      </div>
      <Meter cents={found?.cents} />
      <dl className="facts">
        <dt>Hearing</dt>
        <dd>{fresh ? `${formatNumber(fresh.frequency, 2)} Hz` : '--'}</dd>
        <dt>Target</dt>
        <dd className="control-row">
          {found ? `${formatNumber(midiToFrequency(found.midi, tuning), 2)} Hz` : '--'}
          {found && (
            <IconButton icon="play" label={`Play ${name} as a reference`} onClick={() => audition([found.midi])} />
          )}
        </dd>
      </dl>
      {message[status] && <p className="panel-subline">{message[status]}</p>}
    </Panel>
  )
}
