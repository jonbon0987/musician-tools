// The tuning drone: a sustained, warm reference pitch.
//
// Each "layer" (root, octave below/above, perfect fifth) is a small stack of
// slightly detuned oscillators through a low-pass filter, which gives a
// living, organ-like tone that's easy to tune against — far kinder to the ear
// over long practice sessions than a single raw sine.
//
// "Body" adds weight: a clean sine an octave below each layer's fundamental
// (a sub-oscillator) plus wider unison detuning for thickness — a beefier tone
// without muddiness.

import { getContext, getMaster, getReverb, resume, type Waveform } from './engine'
import { midiToFreq } from './notes'

export type DroneInterval = 'root' | 'octaveDown' | 'octaveUp' | 'fifth' | 'fifthBelow'

const INTERVAL_SEMITONES: Record<DroneInterval, number> = {
  root: 0,
  octaveDown: -12,
  octaveUp: 12,
  fifth: 7,
  // The fifth sitting an octave below the upper fifth (a P5 above the lower
  // octave). Completes a symmetric root+fifth pillar: A2–E3–A3–E4–A4.
  fifthBelow: -5,
}

interface Layer {
  oscillators: OscillatorNode[]
  sub: OscillatorNode
  subGain: GainNode
  gain: GainNode
}

const ATTACK = 0.35
const RELEASE = 0.5
const DETUNE_CENTS = [-6, 0, 6] // three-voice unison spread per layer
const DETUNE_WIDEN = 1.4 // Body widens the unison spread (up to ~±14 cents)
const SUB_LEVEL = 1.15 // sub-oscillator amplitude vs. one main voice, at full Body
const BODY_COMP = 0.45 // headroom pulled back as Body (extra low end) increases

export class Drone {
  private layers = new Map<DroneInterval, Layer>()
  private baseMidi = 69 // A4
  private a4 = 440
  private waveform: Waveform = 'triangle'
  private brightness = 2200 // low-pass cutoff in Hz
  private level = 0.28
  private body = 0.35 // 0..1 — sub weight + unison width
  private active = new Set<DroneInterval>([
    'octaveDown',
    'fifthBelow',
    'root',
    'fifth',
    'octaveUp',
  ])
  private playing = false

  get isPlaying() {
    return this.playing
  }

  get intervals(): DroneInterval[] {
    return [...this.active]
  }

  async start() {
    await resume()
    this.playing = true
    for (const interval of this.active) this.ensureLayer(interval)
  }

  stop() {
    this.playing = false
    for (const interval of [...this.layers.keys()]) this.removeLayer(interval)
  }

  setNote(midi: number, a4: number) {
    this.baseMidi = midi
    this.a4 = a4
    this.retune()
  }

  setWaveform(w: Waveform) {
    this.waveform = w
    // Waveform can't be changed live on an OscillatorNode, so rebuild.
    if (this.playing) this.rebuild()
  }

  setBrightness(hz: number) {
    this.brightness = hz
    // The low-pass filter is created per layer inside ensureLayer(); rebuild
    // so the new cutoff takes effect across all sounding layers.
    if (this.playing) this.rebuild()
  }

  setLevel(level: number) {
    this.level = level
    const ctx = getContext()
    for (const layer of this.layers.values()) {
      layer.gain.gain.setTargetAtTime(this.perLayerGain(), ctx.currentTime, 0.05)
    }
  }

  /** 0..1 — how much sub-octave weight and unison width to add. */
  setBody(body: number) {
    this.body = Math.max(0, Math.min(1, body))
    const ctx = getContext()
    const t = ctx.currentTime
    for (const layer of this.layers.values()) {
      layer.subGain.gain.setTargetAtTime(this.subGainValue(), t, 0.05)
      layer.oscillators.forEach((osc, i) => {
        osc.detune.setTargetAtTime(this.detuneFor(i), t, 0.05)
      })
    }
    // Rebalance overall level for the added low end.
    this.setLevel(this.level)
  }

  toggleInterval(interval: DroneInterval) {
    if (this.active.has(interval)) {
      this.active.delete(interval)
      if (this.playing) this.removeLayer(interval)
    } else {
      this.active.add(interval)
      if (this.playing) this.ensureLayer(interval)
    }
    // Rebalance so more layers don't clip the master.
    if (this.playing) this.setLevel(this.level)
  }

  // Final gain for one layer's envelope: level, spread across the active layers
  // and the unison voices, with a little headroom pulled back for Body.
  private perLayerGain() {
    const count = Math.max(1, this.active.size)
    return this.level / Math.sqrt(count) / DETUNE_CENTS.length / (1 + this.body * BODY_COMP)
  }

  private subGainValue() {
    return this.body * SUB_LEVEL
  }

  private detuneFor(i: number) {
    return DETUNE_CENTS[i] * (1 + this.body * DETUNE_WIDEN)
  }

  private ensureLayer(interval: DroneInterval) {
    if (this.layers.has(interval)) return
    const ctx = getContext()
    const midi = this.baseMidi + INTERVAL_SEMITONES[interval]
    const freq = midiToFreq(midi, this.a4)

    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.connect(getMaster())
    gain.connect(getReverb())

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = this.brightness
    filter.Q.value = 0.6
    filter.connect(gain)

    const oscillators = DETUNE_CENTS.map((_, i) => {
      const osc = ctx.createOscillator()
      osc.type = this.waveform
      osc.frequency.value = freq
      osc.detune.value = this.detuneFor(i)
      osc.connect(filter)
      osc.start()
      return osc
    })

    // Sub-oscillator: a clean sine an octave below, bypassing the low-pass so
    // it stays tight and full. Blended in by Body via subGain.
    const sub = ctx.createOscillator()
    sub.type = 'sine'
    sub.frequency.value = freq / 2
    const subGain = ctx.createGain()
    subGain.gain.value = this.subGainValue()
    sub.connect(subGain)
    subGain.connect(gain)
    sub.start()

    // Smooth fade-in (envelopes both the main voices and the sub).
    gain.gain.setValueAtTime(0, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(this.perLayerGain(), ctx.currentTime + ATTACK)

    this.layers.set(interval, { oscillators, sub, subGain, gain })
  }

  private removeLayer(interval: DroneInterval) {
    const layer = this.layers.get(interval)
    if (!layer) return
    const ctx = getContext()
    const t = ctx.currentTime
    layer.gain.gain.cancelScheduledValues(t)
    layer.gain.gain.setValueAtTime(layer.gain.gain.value, t)
    layer.gain.gain.linearRampToValueAtTime(0, t + RELEASE)
    for (const osc of layer.oscillators) osc.stop(t + RELEASE + 0.05)
    layer.sub.stop(t + RELEASE + 0.05)
    this.layers.delete(interval)
  }

  private retune() {
    const ctx = getContext()
    for (const [interval, layer] of this.layers) {
      const midi = this.baseMidi + INTERVAL_SEMITONES[interval]
      const freq = midiToFreq(midi, this.a4)
      for (const osc of layer.oscillators) {
        osc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.03)
      }
      layer.sub.frequency.setTargetAtTime(freq / 2, ctx.currentTime, 0.03)
    }
  }

  private rebuild() {
    for (const interval of [...this.layers.keys()]) {
      const layer = this.layers.get(interval)!
      // Immediate teardown (no fade) to avoid overlap during rebuild.
      for (const osc of layer.oscillators) {
        try {
          osc.stop()
        } catch {
          /* already stopped */
        }
      }
      try {
        layer.sub.stop()
      } catch {
        /* already stopped */
      }
      this.layers.delete(interval)
    }
    for (const interval of this.active) this.ensureLayer(interval)
    this.setLevel(this.level)
  }
}
