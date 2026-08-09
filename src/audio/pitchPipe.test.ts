import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { playNote } from './pitchPipe'
import { getContext } from './engine'
import { midiToFreq, pitchToMidi } from './notes'
import type { MockAudioContext } from '../test/mockAudio'

const ctx = () => getContext() as unknown as MockAudioContext
const A4 = pitchToMidi(9, 4)

beforeEach(() => ctx().reset())
afterEach(() => vi.useRealTimers())

describe('pitch pipe tuning', () => {
  it('plays the exact target frequency', async () => {
    await playNote(pitchToMidi(9, 4), { waveform: 'triangle', a4: 440, duration: Infinity })
    const main = ctx().oscillators.find((o) => o.type === 'triangle')
    expect(main?.frequency.value).toBeCloseTo(440, 4)
  })

  it('adds a shimmer exactly one octave above', async () => {
    await playNote(pitchToMidi(9, 4), { waveform: 'triangle', a4: 440, duration: Infinity })
    const shimmer = ctx().oscillators.find((o) => o.type === 'sine')
    expect(shimmer?.frequency.value).toBeCloseTo(880, 4)
  })

  it('matches the note math for several pitches', async () => {
    const notes: [number, number][] = [
      [pitchToMidi(0, 4), midiToFreq(pitchToMidi(0, 4))], // C4
      [pitchToMidi(7, 3), midiToFreq(pitchToMidi(7, 3))], // G3
      [pitchToMidi(2, 5), midiToFreq(pitchToMidi(2, 5))], // D5
    ]
    for (const [midi, hz] of notes) {
      ctx().reset()
      await playNote(midi, { waveform: 'triangle', a4: 440, duration: Infinity })
      const main = ctx().oscillators.find((o) => o.type === 'triangle')
      expect(main?.frequency.value).toBeCloseTo(hz, 4)
    }
  })

  it('respects concert pitch', async () => {
    await playNote(pitchToMidi(9, 4), { waveform: 'triangle', a4: 442, duration: Infinity })
    const main = ctx().oscillators.find((o) => o.type === 'triangle')
    expect(main?.frequency.value).toBeCloseTo(442, 4)
  })

  it('defaults to a pure sine at A=440', async () => {
    await playNote(A4, { duration: Infinity })
    const freqs = ctx().oscillators.map((o) => o.frequency.value)
    expect(freqs.some((f) => Math.abs(f - 440) < 0.01)).toBe(true)
    expect(freqs.some((f) => Math.abs(f - 880) < 0.01)).toBe(true) // shimmer
    expect(ctx().oscillators.every((o) => o.type === 'sine')).toBe(true)
  })

  it('sustains until released in Hold mode', async () => {
    const tone = await playNote(A4, { a4: 440, duration: Infinity })
    expect(ctx().oscillators.length).toBeGreaterThan(0)
    expect(ctx().oscillators.every((o) => o.stopTime === null)).toBe(true)
    tone.release()
    expect(ctx().oscillators.every((o) => o.stopTime !== null)).toBe(true)
  })

  it('auto-releases after a finite duration', async () => {
    vi.useFakeTimers()
    await playNote(A4, { a4: 440, duration: 0.5 })
    expect(ctx().oscillators.every((o) => o.stopTime === null)).toBe(true)
    vi.advanceTimersByTime(600) // past the 0.5 s note length
    expect(ctx().oscillators.some((o) => o.stopTime !== null)).toBe(true)
  })
})
