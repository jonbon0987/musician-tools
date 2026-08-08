import { useEffect, useRef, useState } from 'react'
import { Tuner as TunerEngine } from '../audio/tuner'
import { analyzeFrequency } from '../audio/notes'
import { setOutputMuted } from '../audio/engine'
import { useActivity, type ToolId } from '../activity'

import './Tuner.css'

const OTHER_TOOL_NAMES: Record<Exclude<ToolId, 'tuner'>, string> = {
  drone: 'drone',
  metronome: 'metronome',
  pipe: 'pitch pipe',
}

interface Reading {
  name: string
  octave: number
  cents: number
  freq: number
}

const CENTS_RANGE = 50 // needle spans ±50 cents

export function Tuner({ a4 }: { a4: number }) {
  const engineRef = useRef<TunerEngine | null>(null)
  if (!engineRef.current) engineRef.current = new TunerEngine()
  const engine = engineRef.current

  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState<Reading | null>(null)
  const [level, setLevel] = useState(0) // live input level, for the mic meter
  // Silence the app's own playback while the mic is open, so speaker bleed
  // doesn't fool the reading. On by default; turn off to tune against a drone.
  const [muteOthers, setMuteOthers] = useState(true)
  // Smoothed cents for a calm needle.
  const smoothed = useRef(0)
  const a4Ref = useRef(a4)
  a4Ref.current = a4
  const { setActivity, activities } = useActivity()

  // Which *other* tools are currently sounding (everything but the tuner).
  const otherTools = (Object.keys(activities) as ToolId[]).filter((k) => k !== 'tuner')
  const othersActive = otherTools.length > 0

  useEffect(() => () => engine.stop(), [engine])

  // Apply the output mute whenever we're listening with the option on;
  // always restore output when we stop or unmount.
  useEffect(() => {
    setOutputMuted(listening && muteOthers)
    return () => setOutputMuted(false)
  }, [listening, muteOthers])

  const stop = () => {
    engine.stop()
    setListening(false)
    setReading(null)
    setLevel(0)
  }

  // Report to the global "now sounding" bar while the mic is live.
  useEffect(() => {
    if (listening) {
      setActivity('tuner', { label: 'Tuner · mic on', stop })
    } else {
      setActivity('tuner', null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listening, setActivity])

  const start = async () => {
    setError(null)
    try {
      await engine.start((r) => {
        setLevel(r.rms)
        if (r.freq) {
          const info = analyzeFrequency(r.freq, a4Ref.current)
          smoothed.current += (info.cents - smoothed.current) * 0.25
          setReading({
            name: info.name,
            octave: info.octave,
            cents: Math.round(smoothed.current),
            freq: info.freq,
          })
        } else {
          setReading(null)
        }
      })
      setListening(true)
    } catch (e) {
      const err = e as DOMException
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError('Microphone access was blocked. Enable it in your browser to use the tuner.')
      } else if (err.name === 'NotFoundError') {
        setError('No microphone was found on this device.')
      } else {
        setError('Could not start the microphone.')
      }
    }
  }

  const cents = reading?.cents ?? 0
  const clampedCents = Math.max(-CENTS_RANGE, Math.min(CENTS_RANGE, cents))
  const angle = (clampedCents / CENTS_RANGE) * 45 // degrees
  const inTune = reading !== null && Math.abs(cents) <= 5
  const state = !reading ? 'idle' : inTune ? 'in' : cents < 0 ? 'flat' : 'sharp'

  // Readable list of the other sounding tools, e.g. "drone and metronome".
  const otherNames = otherTools.map((k) => OTHER_TOOL_NAMES[k as Exclude<ToolId, 'tuner'>])
  const otherList =
    otherNames.length <= 1
      ? otherNames[0] ?? ''
      : otherNames.length === 2
        ? `${otherNames[0]} and ${otherNames[1]}`
        : `${otherNames.slice(0, -1).join(', ')}, and ${otherNames[otherNames.length - 1]}`

  // Only warn about speaker bleed when it can actually happen: mic open, other
  // tools playing, and the user has chosen not to mute them.
  const showBleedWarning = listening && !muteOthers && othersActive
  const showMutedNote = listening && muteOthers && othersActive

  return (
    <section className="panel tuner">
      <div className="panel__eyebrow">Chromatic Tuner</div>
      <h2 className="panel__heading">Check your intonation</h2>

      <div className={`tuner__head tuner__head--${state}`}>
        <div className="tuner__note-block">
          <span className="tuner__note readout">{reading ? reading.name : '—'}</span>
          <span className="tuner__oct readout">{reading ? reading.octave : ''}</span>
        </div>
        <div className="tuner__cents readout">{reading ? `${cents > 0 ? '+' : ''}${cents}¢` : '—'}</div>
      </div>

      <div className={`tuner__dial tuner__dial--${state}`}>
        <div className="tuner__ticks">
          {Array.from({ length: 11 }).map((_, i) => (
            <span key={i} className="tuner__tick" style={{ transform: `rotate(${-45 + i * 9}deg)` }} data-major={i % 5 === 0} />
          ))}
        </div>
        <div className="tuner__needle" style={{ transform: `rotate(${angle}deg)` }} />
        <div className="tuner__hub" />
        <div className="tuner__labels">
          <span>♭</span>
          <span>♯</span>
        </div>
      </div>

      <div className="tuner__freq readout">
        {reading
          ? `${reading.freq.toFixed(1)} Hz`
          : listening
            ? 'Listening — play or sing a note'
            : 'Not listening'}
      </div>

      {listening && (
        <div className="tuner__meter" aria-hidden="true" title="Microphone input level">
          <span
            className="tuner__meter-fill"
            style={{ width: `${Math.min(100, Math.round(Math.sqrt(level) * 320))}%` }}
          />
        </div>
      )}

      {error && <p className="tuner__error">{error}</p>}

      <div className="tuner__actions">
        {listening ? (
          <button className="chip tuner__toggle" onClick={stop}>Stop listening</button>
        ) : (
          <button className="chip tuner__toggle tuner__toggle--go" onClick={start}>Start microphone</button>
        )}
        <button
          className="chip"
          aria-pressed={muteOthers}
          onClick={() => setMuteOthers((v) => !v)}
          title="Silence the drone, metronome, and pitch pipe while the mic is open"
        >
          {muteOthers ? 'Muting other tools' : 'Mute other tools'}
        </button>
      </div>

      {showBleedWarning ? (
        <p className="tuner__notice tuner__notice--warn">
          🎧 Your mic is also hearing the {otherList}. Use headphones — or turn on “Mute other
          tools” — so the reading stays accurate.
        </p>
      ) : showMutedNote ? (
        <p className="tuner__notice">
          The {otherList} {otherTools.length > 1 ? 'are' : 'is'} muted while you tune. Turn off
          “Muting other tools” to tune against {otherTools.length > 1 ? 'them' : 'it'}.
        </p>
      ) : (
        <p className="hint tuner__hint">
          Play or sing a sustained note. Green means you're within 5 cents of concert pitch. The
          tuner respects the concert-pitch setting up top.
        </p>
      )}
    </section>
  )
}
