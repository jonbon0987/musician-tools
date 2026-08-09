import { useEffect, useRef, useState } from 'react'
import { Metronome as MetronomeEngine, ACCENT, type AccentLevel } from '../audio/metronome'
import {
  PRESETS,
  clampBpm,
  clampNumerator,
  nextAccentLevel,
  presetMatches,
  resizeAccents,
  tapTempo,
  tempoTerm,
  type MeterPreset,
} from '../audio/metronomeLogic'
import { Slider } from './Slider'
import { PlayIcon, StopIcon } from './icons'
import { useActivity } from '../activity'
import './Metronome.css'

const DENOMINATORS = [2, 4, 8, 16]
const SUBDIVISIONS = [
  { id: 1, label: '♩' },
  { id: 2, label: '♫' },
  { id: 3, label: '♩³' },
  { id: 4, label: '♬' },
]

const INITIAL_ACCENTS = PRESETS[0].accents

export function Metronome() {
  const engineRef = useRef<MetronomeEngine | null>(null)
  if (!engineRef.current) engineRef.current = new MetronomeEngine()
  const engine = engineRef.current

  const [bpm, setBpm] = useState(100)
  const [numerator, setNumerator] = useState(4)
  const [denominator, setDenominator] = useState(4)
  const [accents, setAccents] = useState<AccentLevel[]>(INITIAL_ACCENTS)
  const [subdivision, setSubdivision] = useState(1)
  const [playing, setPlaying] = useState(false)
  const [currentBeat, setCurrentBeat] = useState(-1)

  const tapTimes = useRef<number[]>([])
  const { setActivity } = useActivity()

  useEffect(() => {
    engine.bpm = bpm
  }, [engine, bpm])
  useEffect(() => {
    engine.beatsPerMeasure = numerator
  }, [engine, numerator])
  useEffect(() => {
    engine.beatUnit = denominator
  }, [engine, denominator])
  useEffect(() => {
    engine.subdivision = subdivision
  }, [engine, subdivision])
  useEffect(() => {
    engine.accents = accents
  }, [engine, accents])

  useEffect(() => {
    engine.setCallback((beatIndex, _level, isSub) => {
      if (!isSub) setCurrentBeat(beatIndex)
    })
    return () => {
      engine.setCallback(null)
      engine.stop()
    }
  }, [engine])

  useEffect(() => {
    if (playing) {
      setActivity('metronome', {
        label: `Metro · ${bpm} bpm`,
        stop: () => {
          engine.stop()
          setPlaying(false)
          setCurrentBeat(-1)
        },
      })
    } else {
      setActivity('metronome', null)
    }
  }, [playing, bpm, engine, setActivity])

  const toggle = async () => {
    if (playing) {
      engine.stop()
      setPlaying(false)
      setCurrentBeat(-1)
    } else {
      await engine.start()
      setPlaying(true)
    }
  }

  const tap = () => {
    const taps = tapTimes.current
    taps.push(performance.now())
    while (taps.length > 8) taps.shift()
    const next = tapTempo(taps)
    if (next !== null) setBpm(next)
  }

  const nudge = (d: number) => setBpm((b) => clampBpm(b + d))

  // Resize the accent pattern when the beat count changes, keeping existing
  // accents and defaulting new beats to normal (downbeat stays strong).
  const changeNumerator = (n: number) => {
    const clamped = clampNumerator(n)
    setNumerator(clamped)
    setAccents((prev) => resizeAccents(prev, clamped))
  }

  // Tap a beat to cycle its accent: normal → strong → off → normal.
  const cycleAccent = (i: number) => {
    setAccents((prev) => {
      const next = [...prev]
      next[i] = nextAccentLevel(prev[i])
      return next
    })
  }

  const applyPreset = (p: MeterPreset) => {
    setNumerator(p.num)
    setDenominator(p.den)
    setAccents(p.accents.slice())
  }

  const isActivePreset = (p: MeterPreset) => presetMatches(p, numerator, denominator, accents)

  return (
    <section className="panel metro">
      <div className="panel__eyebrow">Metronome</div>
      <h2 className="panel__heading">Keep the pulse</h2>

      <div className="metro__display">
        <button className="metro__nudge" onClick={() => nudge(-1)} aria-label="Slower">−</button>
        <div className="metro__bpm">
          <span className="metro__bpm-num readout" data-beat={currentBeat === 0}>{bpm}</span>
          <span className="metro__bpm-unit">BPM · {tempoTerm(bpm)}</span>
        </div>
        <button className="metro__nudge" onClick={() => nudge(1)} aria-label="Faster">+</button>
      </div>

      <Slider min={30} max={300} value={bpm} onChange={(v) => setBpm(Math.round(v))} aria-label="Tempo in beats per minute" />

      <div className="metro__pattern" role="group" aria-label="Beat accents — tap a beat to change its accent">
        {accents.map((level, i) => (
          <button
            key={i}
            className="metro__beat"
            data-level={level}
            data-on={currentBeat === i}
            onClick={() => cycleAccent(i)}
            aria-label={`Beat ${i + 1}: ${level === ACCENT.STRONG ? 'accented' : level === ACCENT.OFF ? 'silent' : 'normal'}`}
          />
        ))}
      </div>
      <p className="metro__pattern-hint">Tap a beat to cycle accent · strong → normal → silent</p>

      <div className="metro__transport">
        <button className="chip metro__tap" onClick={tap}>Tap</button>
        <button className="transport" data-on={playing} onClick={toggle} aria-label={playing ? 'Stop metronome' : 'Start metronome'}>
          {playing ? <StopIcon /> : <PlayIcon />}
        </button>
        <div className="metro__sig" aria-label="Time signature">
          <span className="metro__sig-num">{numerator}</span>
          <span className="metro__sig-den">{denominator}</span>
        </div>
      </div>

      <div className="divider" />

      <div className="metro__controls">
        <div className="metro__control">
          <div className="field-label">Beats</div>
          <div className="stepper">
            <button onClick={() => changeNumerator(numerator - 1)} aria-label="Fewer beats">−</button>
            <span className="readout">{numerator}</span>
            <button onClick={() => changeNumerator(numerator + 1)} aria-label="More beats">+</button>
          </div>
        </div>
        <div className="metro__control">
          <div className="field-label">Beat unit</div>
          <div className="seg">
            {DENOMINATORS.map((d) => (
              <button key={d} aria-pressed={denominator === d} onClick={() => setDenominator(d)}>
                {d}
              </button>
            ))}
          </div>
        </div>
        <div className="metro__control">
          <div className="field-label">Subdivision</div>
          <div className="seg">
            {SUBDIVISIONS.map((s) => (
              <button key={s.id} aria-pressed={subdivision === s.id} onClick={() => setSubdivision(s.id)} className="metro__subdiv">
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="field-label metro__presets-label">Common meters</div>
      <div className="metro__presets">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            className="chip metro__preset"
            aria-pressed={isActivePreset(p)}
            onClick={() => applyPreset(p)}
          >
            {p.label}
          </button>
        ))}
      </div>
    </section>
  )
}
