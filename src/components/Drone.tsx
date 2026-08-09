import { useEffect, useMemo, useRef, useState } from 'react'
import { Drone as DroneEngine, type DroneInterval } from '../audio/drone'
import type { Waveform } from '../audio/engine'
import { midiToLabel, pitchToMidi, NOTE_NAMES } from '../audio/notes'
import { Keyboard } from './Keyboard'
import { Slider } from './Slider'
import { PlayIcon, StopIcon } from './icons'
import { useActivity } from '../activity'
import './Drone.css'

const WAVEFORMS: { id: Waveform; label: string }[] = [
  { id: 'sine', label: 'Pure' },
  { id: 'triangle', label: 'Reed' },
  { id: 'sawtooth', label: 'String' },
  { id: 'square', label: 'Organ' },
]

const HARMONY: { id: DroneInterval; label: string; hint: string }[] = [
  { id: 'octaveDown', label: 'Oct −', hint: 'Octave below' },
  { id: 'fifthBelow', label: '5th −', hint: 'Perfect fifth in the lower octave' },
  { id: 'root', label: 'Root', hint: 'The note itself' },
  { id: 'fifth', label: '5th +', hint: 'Perfect fifth above' },
  { id: 'octaveUp', label: 'Oct +', hint: 'Octave above' },
]

export function Drone({ a4 }: { a4: number }) {
  const engineRef = useRef<DroneEngine | null>(null)
  if (!engineRef.current) engineRef.current = new DroneEngine()
  const engine = engineRef.current

  const [pitchClass, setPitchClass] = useState(9) // A
  const [octave, setOctave] = useState(4)
  const [playing, setPlaying] = useState(false)
  const [waveform, setWaveform] = useState<Waveform>('triangle')
  const [brightness, setBrightness] = useState(2200)
  const [level, setLevel] = useState(28)
  const [body, setBody] = useState(35)
  const [intervals, setIntervals] = useState<Set<DroneInterval>>(
    new Set(['octaveDown', 'fifthBelow', 'root', 'fifth', 'octaveUp']),
  )

  const midi = pitchToMidi(pitchClass, octave)
  const label = useMemo(() => midiToLabel(midi), [midi])
  const { setActivity } = useActivity()

  useEffect(() => {
    engine.setNote(midi, a4)
  }, [engine, midi, a4])

  useEffect(() => () => engine.stop(), [engine])

  // Report to the global "now sounding" bar while playing.
  useEffect(() => {
    if (playing) {
      setActivity('drone', {
        label: `Drone · ${label.name}${label.octave}`,
        stop: () => {
          engine.stop()
          setPlaying(false)
        },
      })
    } else {
      setActivity('drone', null)
    }
  }, [playing, label, engine, setActivity])

  const toggle = async () => {
    if (playing) {
      engine.stop()
      setPlaying(false)
    } else {
      engine.setNote(midi, a4)
      engine.setWaveform(waveform)
      engine.setBrightness(brightness)
      engine.setBody(body / 100)
      engine.setLevel(level / 100)
      await engine.start()
      setPlaying(true)
    }
  }

  const changeWaveform = (w: Waveform) => {
    setWaveform(w)
    engine.setWaveform(w)
  }
  const changeBrightness = (hz: number) => {
    setBrightness(hz)
    engine.setBrightness(hz)
  }
  const changeLevel = (v: number) => {
    setLevel(v)
    engine.setLevel(v / 100)
  }
  const changeBody = (v: number) => {
    setBody(v)
    engine.setBody(v / 100)
  }
  const toggleInterval = (id: DroneInterval) => {
    engine.toggleInterval(id)
    setIntervals(new Set(engine.intervals))
  }

  return (
    <section className="panel drone">
      <div className="panel__eyebrow">Tuning Drone</div>
      <h2 className="panel__heading">Hold a reference pitch</h2>
      <p className="panel__note">
        A warm, sustained tone to tune, sing, and center intonation against. Add an octave or
        fifth to build a fuller harmonic anchor for the whole ensemble.
      </p>

      <div className="drone__stage">
        <div className="drone__note" data-on={playing}>
          <span className="drone__note-name readout">{label.name}</span>
          <span className="drone__note-oct readout">{label.octave}</span>
          <span className="drone__note-hz readout">{(a4 * Math.pow(2, (midi - 69) / 12)).toFixed(1)} Hz</span>
        </div>
        <button className="transport" data-on={playing} onClick={toggle} aria-label={playing ? 'Stop drone' : 'Start drone'}>
          {playing ? <StopIcon /> : <PlayIcon />}
        </button>
      </div>

      <Keyboard value={pitchClass} onChange={setPitchClass} active={playing ? pitchClass : null} />

      <div className="row" style={{ justifyContent: 'space-between', marginTop: 18 }}>
        <div>
          <div className="field-label">Octave</div>
          <div className="stepper">
            <button onClick={() => setOctave((o) => Math.max(1, o - 1))} aria-label="Octave down">−</button>
            <span className="readout">{octave}</span>
            <button onClick={() => setOctave((o) => Math.min(7, o + 1))} aria-label="Octave up">+</button>
          </div>
        </div>
        <div className="drone__spelling">
          {NOTE_NAMES[pitchClass]}
          <sub>{octave}</sub>
        </div>
      </div>

      <div className="divider" />

      <div className="field-label">Harmony</div>
      <div className="row">
        {HARMONY.map((h) => (
          <button
            key={h.id}
            className="chip"
            aria-pressed={intervals.has(h.id)}
            title={h.hint}
            onClick={() => toggleInterval(h.id)}
          >
            {h.label}
          </button>
        ))}
      </div>

      <div className="divider" />

      <div className="field-label">Timbre</div>
      <div className="seg">
        {WAVEFORMS.map((w) => (
          <button key={w.id} aria-pressed={waveform === w.id} onClick={() => changeWaveform(w.id)}>
            {w.label}
          </button>
        ))}
      </div>

      <div className="drone__sliders">
        <label>
          <div className="field-label">Warmth</div>
          <Slider min={600} max={5000} step={50} value={brightness} onChange={changeBrightness} aria-label="Timbre warmth" />
        </label>
        <label>
          <div className="field-label">Body</div>
          <Slider min={0} max={100} value={body} onChange={changeBody} aria-label="Body — sub-octave weight and thickness" />
        </label>
        <label>
          <div className="field-label">Volume</div>
          <Slider min={0} max={60} value={level} onChange={changeLevel} aria-label="Drone volume" />
        </label>
      </div>
    </section>
  )
}
