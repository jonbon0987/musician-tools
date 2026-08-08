// Pitch pipe: play a single reference note on demand with a pleasant,
// bell-like envelope. Notes ring and release; holding retriggers cleanly.

import { getMaster, getReverb, resume, type Waveform } from './engine'
import { midiToFreq } from './notes'

export interface PitchPipeOptions {
  waveform?: Waveform
  a4?: number
  duration?: number // sustain length in seconds; Infinity to hold
}

export interface ActiveTone {
  release: () => void
}

export async function playNote(midi: number, opts: PitchPipeOptions = {}): Promise<ActiveTone> {
  const { waveform = 'sine', a4 = 440, duration = 1.6 } = opts
  const ctx = await resume()
  const freq = midiToFreq(midi, a4)

  const osc = ctx.createOscillator()
  const shimmer = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = waveform
  osc.frequency.value = freq
  // A soft octave shimmer gives the pipe body without muddiness.
  shimmer.type = 'sine'
  shimmer.frequency.value = freq * 2
  const shimmerGain = ctx.createGain()
  shimmerGain.gain.value = 0.12
  shimmer.connect(shimmerGain)

  osc.connect(gain)
  shimmerGain.connect(gain)
  gain.connect(getMaster())
  gain.connect(getReverb())

  const t = ctx.currentTime
  const peak = 0.5
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.02)

  osc.start(t)
  shimmer.start(t)

  const release = (releaseTime = 0.4) => {
    const rt = ctx.currentTime
    gain.gain.cancelScheduledValues(rt)
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), rt)
    gain.gain.exponentialRampToValueAtTime(0.0001, rt + releaseTime)
    osc.stop(rt + releaseTime + 0.05)
    shimmer.stop(rt + releaseTime + 0.05)
  }

  if (duration !== Infinity) {
    // Gentle decay to a sustained body, then auto-release.
    gain.gain.exponentialRampToValueAtTime(peak * 0.6, t + 0.4)
    window.setTimeout(() => release(0.5), duration * 1000)
  }

  return { release }
}
