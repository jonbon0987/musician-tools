import { describe, it, expect } from 'vitest'
import { detectPitch } from './tuner'
import { analyzeFrequency, midiToFreq, pitchToMidi } from './notes'

const SR = 44100
const N = 4096 // must match the tuner's analysis window (FFT_SIZE)

// Deterministic PRNG so the "with noise" tones are reproducible (no flaky runs).
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A realistic-ish pitched tone: fundamental + harmonics, quiet, with noise. */
function makeTone(freq: number, amp = 0.06, noise = 0.01) {
  const rand = mulberry32(Math.round(freq * 1000) + 1)
  const buf = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    const t = i / SR
    buf[i] =
      amp * Math.sin(2 * Math.PI * freq * t) +
      amp * 0.5 * Math.sin(2 * Math.PI * freq * 2 * t) +
      amp * 0.3 * Math.sin(2 * Math.PI * freq * 3 * t) +
      noise * (rand() * 2 - 1)
  }
  return buf
}

const centsOff = (detected: number, target: number) => 1200 * Math.log2(detected / target)

describe('tuner pitch detection (detectPitch)', () => {
  const cases: [string, number][] = [
    ['E2', 82.41],
    ['A2', 110.0],
    ['D3', 146.83],
    ['G3', 196.0],
    ['A3', 220.0],
    ['C4', 261.63],
    ['A4', 440.0],
    ['C5', 523.25],
    ['A5', 880.0],
    ['E6', 1318.51],
  ]

  for (const [name, freq] of cases) {
    it(`detects ${name} (${freq} Hz) within 5 cents`, () => {
      const r = detectPitch(makeTone(freq), SR)
      expect(r.freq).not.toBeNull()
      expect(Math.abs(centsOff(r.freq as number, freq))).toBeLessThan(5)
      // Confidence high enough to pass the tuner's gate.
      expect(r.clarity).toBeGreaterThan(0.6)
    })
  }

  it('does not drop or add an octave (fundamental, not a harmonic)', () => {
    for (const [, freq] of cases) {
      const r = detectPitch(makeTone(freq), SR)
      const ratio = (r.freq as number) / freq
      // A dropped/added octave would be ~0.5 or ~2.0.
      expect(ratio).toBeGreaterThan(0.97)
      expect(ratio).toBeLessThan(1.03)
    }
  })

  it('agrees with the note math end-to-end (A440 → A4, ~0¢)', () => {
    const a4 = midiToFreq(pitchToMidi(9, 4), 440) // 440
    const r = detectPitch(makeTone(a4), SR)
    expect(Math.abs(centsOff(r.freq as number, a4))).toBeLessThan(3)
  })

  it('reports no pitch for silence', () => {
    expect(detectPitch(new Float32Array(N), SR).freq).toBeNull()
  })

  it('reports no pitch for near-silent noise', () => {
    const buf = new Float32Array(N)
    for (let i = 0; i < N; i++) buf[i] = 0.0005 * (Math.random() * 2 - 1)
    expect(detectPitch(buf, SR).freq).toBeNull()
  })

  it('never reports a frequency outside 40–2000 Hz', () => {
    for (const freq of [30, 55, 1975, 2500, 3500]) {
      const r = detectPitch(makeTone(freq), SR)
      if (r.freq !== null) {
        expect(r.freq).toBeGreaterThanOrEqual(40)
        expect(r.freq).toBeLessThanOrEqual(2000)
      }
    }
  })

  it('reads sharp and flat tones correctly end-to-end (detect → cents)', () => {
    const sharp = analyzeFrequency(detectPitch(makeTone(440 * 2 ** (20 / 1200)), SR).freq as number)
    expect(sharp.name).toBe('A')
    expect(sharp.cents).toBeGreaterThan(10) // clearly sharp (~+20¢)

    const flat = analyzeFrequency(detectPitch(makeTone(440 * 2 ** (-20 / 1200)), SR).freq as number)
    expect(flat.name).toBe('A')
    expect(flat.cents).toBeLessThan(-10) // clearly flat (~−20¢)
  })
})
