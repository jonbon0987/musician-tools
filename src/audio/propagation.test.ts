import { describe, it, expect, beforeEach } from 'vitest'
import { Drone } from './drone'
import { playNote } from './pitchPipe'
import { analyzeFrequency, midiToFreq, pitchToMidi } from './notes'
import { getContext } from './engine'
import type { MockAudioContext, MockOscillator } from '../test/mockAudio'

const ctx = () => getContext() as unknown as MockAudioContext
const A4 = pitchToMidi(9, 4)

beforeEach(() => ctx().reset())

async function droneRootFreq(midi: number, a4: number) {
  ctx().reset()
  const d = new Drone()
  d.setNote(midi, a4)
  await d.start()
  // The root layer's main voices sit at midiToFreq(midi, a4); pick the centre
  // (0-detune) voice.
  const expected = midiToFreq(midi, a4)
  const match = ctx().oscillators.find(
    (o: MockOscillator) => Math.abs(o.frequency.value - expected) < 0.01 && o.detune.value === 0,
  )
  return match?.frequency.value
}

async function pipeFreq(midi: number, a4: number) {
  ctx().reset()
  await playNote(midi, { waveform: 'triangle', a4, duration: Infinity })
  return ctx().oscillators.find((o) => o.type === 'triangle')?.frequency.value
}

describe('concert-pitch propagation across all tools', () => {
  it('every tool agrees on A4 at the standard 440 Hz', async () => {
    expect(await droneRootFreq(A4, 440)).toBeCloseTo(440, 4)
    expect(await pipeFreq(A4, 440)).toBeCloseTo(440, 4)
    // Tuner: a 440 Hz tone reads as A4, dead on.
    const t = analyzeFrequency(440, 440)
    expect(t.name).toBe('A')
    expect(t.octave).toBe(4)
    expect(t.cents).toBe(0)
  })

  it('shifting concert pitch to 442 shifts every tool identically', async () => {
    const drone = await droneRootFreq(A4, 442)
    const pipe = await pipeFreq(A4, 442)
    expect(drone).toBeCloseTo(442, 4)
    expect(pipe).toBeCloseTo(442, 4)
    // The drone and pipe produce the same reference; the tuner set to 442 hears
    // that exact tone as perfectly in tune.
    expect(analyzeFrequency(drone as number, 442).cents).toBe(0)
    expect(analyzeFrequency(pipe as number, 442).cents).toBe(0)
  })

  it('is self-consistent: a drone tone read back by the tuner is in tune at any A4', async () => {
    for (const a4 of [415, 430, 440, 442, 446]) {
      const drone = (await droneRootFreq(A4, a4)) as number
      const reading = analyzeFrequency(drone, a4)
      expect(reading.name).toBe('A')
      expect(Math.abs(reading.cents)).toBeLessThanOrEqual(0)
    }
  })

  it('detects the mismatch when the tuner reference disagrees with the source', async () => {
    // Play A4 tuned to 440, but read it on a tuner set to 442 → reads flat.
    const source = (await droneRootFreq(A4, 440)) as number
    const reading = analyzeFrequency(source, 442)
    expect(reading.name).toBe('A')
    expect(reading.cents).toBeLessThan(0) // 440 is flat relative to a 442 reference
    // ~ -7.85 cents
    expect(reading.cents).toBeCloseTo(Math.round(1200 * Math.log2(440 / 442)), 0)
  })
})
