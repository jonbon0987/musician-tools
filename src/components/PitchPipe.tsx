import { useEffect, useRef, useState } from 'react'
import type { Waveform } from '../audio/engine'
import { playNote, type ActiveTone } from '../audio/pitchPipe'
import { midiToLabel, pitchToMidi, NOTE_NAMES } from '../audio/notes'
import { Keyboard } from './Keyboard'
import { useActivity } from '../activity'
import './PitchPipe.css'

const WAVEFORMS: { id: Waveform; label: string }[] = [
  { id: 'sine', label: 'Pure' },
  { id: 'triangle', label: 'Soft' },
  { id: 'sawtooth', label: 'Bright' },
]

export function PitchPipe({ a4 }: { a4: number }) {
  const [octave, setOctave] = useState(4)
  const [waveform, setWaveform] = useState<Waveform>('sine')
  const [sustain, setSustain] = useState(false)
  const [lastMidi, setLastMidi] = useState<number | null>(null)
  const [activePc, setActivePc] = useState<number | null>(null)
  const [holdingMidi, setHoldingMidi] = useState<number | null>(null)

  const held = useRef<ActiveTone | null>(null)
  const { setActivity } = useActivity()

  useEffect(() => () => held.current?.release(), [])

  const strike = async (pitchClass: number) => {
    const midi = pitchToMidi(pitchClass, octave)
    setLastMidi(midi)
    setActivePc(pitchClass)

    held.current?.release()
    held.current = null

    const tone = await playNote(midi, {
      waveform,
      a4,
      duration: sustain ? Infinity : 1.6,
    })
    if (sustain) {
      held.current = tone
      setHoldingMidi(midi)
    } else {
      setHoldingMidi(null)
      window.setTimeout(() => setActivePc((p) => (p === pitchClass ? null : p)), 1600)
    }
  }

  const stopSustain = () => {
    held.current?.release()
    held.current = null
    setActivePc(null)
    setHoldingMidi(null)
  }

  // Report a held pitch to the global "now sounding" bar.
  useEffect(() => {
    if (holdingMidi !== null) {
      const l = midiToLabel(holdingMidi)
      setActivity('pipe', { label: `Pipe · ${l.name}${l.octave}`, stop: stopSustain })
    } else {
      setActivity('pipe', null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdingMidi, setActivity])

  const label = lastMidi !== null ? midiToLabel(lastMidi) : null

  return (
    <section className="panel pipe">
      <div className="panel__eyebrow">Pitch Pipe</div>
      <h2 className="panel__heading">Give the note</h2>
      <p className="panel__note">
        Tap any pitch for an instant reference — a starting note for the choir, a string to tune,
        an interval to check. Switch on Hold to sustain the pitch.
      </p>

      <div className="pipe__readout">
        <span className="pipe__note readout">{label ? label.name : '—'}</span>
        <span className="pipe__oct readout">{label ? label.octave : ''}</span>
      </div>

      <Keyboard value={activePc ?? -1} onChange={strike} active={activePc} />

      <div className="row pipe__controls">
        <div>
          <div className="field-label">Octave</div>
          <div className="stepper">
            <button onClick={() => setOctave((o) => Math.max(2, o - 1))} aria-label="Octave down">−</button>
            <span className="readout">{octave}</span>
            <button onClick={() => setOctave((o) => Math.min(6, o + 1))} aria-label="Octave up">+</button>
          </div>
        </div>

        <div>
          <div className="field-label">Tone</div>
          <div className="seg">
            {WAVEFORMS.map((w) => (
              <button key={w.id} aria-pressed={waveform === w.id} onClick={() => setWaveform(w.id)}>
                {w.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="field-label">Mode</div>
          <button
            className="chip"
            aria-pressed={sustain}
            onClick={() => {
              const next = !sustain
              setSustain(next)
              if (!next) stopSustain()
            }}
          >
            {sustain ? 'Hold · on' : 'Hold · off'}
          </button>
        </div>
      </div>

      {holdingMidi !== null && (
        <button className="chip pipe__stop" onClick={stopSustain}>
          Stop {NOTE_NAMES[activePc ?? 0]}
          {octave}
        </button>
      )}
    </section>
  )
}
