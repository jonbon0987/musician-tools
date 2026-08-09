import { describe, it, expect, beforeEach } from 'vitest'
import { Drone } from './drone'
import { getContext } from './engine'
import { midiToFreq, pitchToMidi } from './notes'
import type { MockAudioContext, MockOscillator } from '../test/mockAudio'

const ctx = () => getContext() as unknown as MockAudioContext
// Default timbre is 'triangle', so main voices are triangles and the
// sub-oscillators are the sines.
const mains = () => ctx().oscillators.filter((o) => o.type === 'triangle')
const subs = () => ctx().oscillators.filter((o) => o.type === 'sine')
const countNear = (list: MockOscillator[], hz: number) =>
  list.filter((o) => Math.abs(o.frequency.value - hz) < 0.05).length

async function startDrone(midi: number, a4 = 440) {
  const d = new Drone()
  d.setNote(midi, a4)
  await d.start()
  return d
}

beforeEach(() => ctx().reset())

describe('drone tuning', () => {
  it('sounds the default stack (±octave, both fifths, root) at the right frequencies', async () => {
    await startDrone(pitchToMidi(9, 4), 440) // A4

    // 5 layers × 3 unison voices, plus one sub each.
    expect(mains().length).toBe(15)
    expect(subs().length).toBe(5)

    const A4 = 440
    expect(countNear(mains(), A4)).toBe(3) // root
    expect(countNear(mains(), A4 / 2)).toBe(3) // octave down (A3 = 220)
    expect(countNear(mains(), A4 * 2)).toBe(3) // octave up (A5 = 880)
    expect(countNear(mains(), midiToFreq(pitchToMidi(4, 5)))).toBe(3) // upper fifth (E5)
    expect(countNear(mains(), midiToFreq(pitchToMidi(4, 4)))).toBe(3) // lower fifth (E4)
  })

  it('builds a symmetric root+fifth pillar (A3–E4–A4–E5–A5)', async () => {
    await startDrone(pitchToMidi(9, 4), 440)
    const freqs = [...new Set(mains().map((o) => o.frequency.value))].sort((a, b) => a - b)
    const root = 440

    expect(freqs.length).toBe(5)
    expect(freqs[0] / root).toBeCloseTo(0.5, 6) // octave down
    expect(freqs[1] / root).toBeCloseTo(Math.pow(2, -5 / 12), 6) // lower fifth (root −5)
    expect(freqs[2]).toBeCloseTo(root, 6) // root
    expect(freqs[3] / root).toBeCloseTo(Math.pow(2, 7 / 12), 6) // upper fifth (root +7)
    expect(freqs[4] / root).toBeCloseTo(2, 6) // octave up
    // The two fifths are exactly an octave apart.
    expect(freqs[3] / freqs[1]).toBeCloseTo(2, 6)
    // Only two pitch classes sound: the root (A) and its fifth (E).
    const classes = new Set(freqs.map((f) => Math.round(12 * Math.log2(f / root) + 120) % 12))
    expect(classes).toEqual(new Set([0, 7])) // unison and perfect fifth only
  })

  it('puts each sub exactly one octave below its layer', async () => {
    await startDrone(pitchToMidi(9, 4), 440)
    const subFreqs = subs()
      .map((o) => o.frequency.value)
      .sort((a, b) => a - b)
    // half of {220 (A3), 329.63 (E4), 440 (A4), 659.26 (E5), 880 (A5)}
    expect(subFreqs.length).toBe(5)
    expect(subFreqs[0]).toBeCloseTo(110, 2) // A2
    expect(subFreqs[1]).toBeCloseTo(midiToFreq(pitchToMidi(4, 4)) / 2, 2) // E3
    expect(subFreqs[2]).toBeCloseTo(220, 2) // A3
    expect(subFreqs[3]).toBeCloseTo(midiToFreq(pitchToMidi(4, 5)) / 2, 2) // E4
    expect(subFreqs[4]).toBeCloseTo(440, 2) // A4
  })

  it('detunes the three unison voices symmetrically around the pitch', async () => {
    await startDrone(pitchToMidi(9, 4), 440)
    const detunes = [...new Set(mains().map((o) => Math.round(o.detune.value * 100) / 100))].sort(
      (a, b) => a - b,
    )
    expect(detunes.length).toBe(3)
    expect(detunes[1]).toBe(0) // centre voice
    expect(detunes[0]).toBeCloseTo(-detunes[2], 6) // symmetric spread
    expect(detunes[2]).toBeGreaterThan(0)
  })

  it('follows the concert-pitch reference', async () => {
    await startDrone(pitchToMidi(9, 4), 442) // A4 at A=442
    expect(countNear(mains(), 442)).toBe(3)
    expect(countNear(mains(), 884)).toBe(3) // octave up
  })

  it('tunes to whatever note is selected', async () => {
    await startDrone(pitchToMidi(0, 4), 440) // C4
    const c4 = midiToFreq(pitchToMidi(0, 4))
    expect(c4).toBeCloseTo(261.6256, 3)
    expect(countNear(mains(), c4)).toBe(3)
  })

  it('retunes live when the note changes mid-drone', async () => {
    const d = await startDrone(pitchToMidi(9, 4), 440) // A4
    const c5 = pitchToMidi(0, 5)
    d.setNote(c5, 440)
    // Existing voices glide to the new pitch (no rebuild).
    expect(countNear(mains(), midiToFreq(c5))).toBe(3)
  })
})

const running = () => ctx().oscillators.filter((o) => o.stopTime === null)

describe('drone layering & levels', () => {
  it('adds and removes harmony layers', async () => {
    const d = await startDrone(pitchToMidi(9, 4), 440)
    // 5 layers × (3 mains + 1 sub) = 20 voices sounding.
    expect(running().length).toBe(20)

    d.toggleInterval('octaveUp') // remove the octave-up layer
    expect(running().length).toBe(16)
    // Its three 880 Hz voices are now stopped.
    expect(
      ctx().oscillators.filter((o) => Math.abs(o.frequency.value - 880) < 0.05 && o.stopTime !== null)
        .length,
    ).toBe(3)

    d.toggleInterval('octaveUp') // add it back
    expect(running().length).toBe(20)

    d.toggleInterval('fifthBelow') // and the lower fifth can be removed too
    expect(running().length).toBe(16)
  })

  it('keeps a consistent level from fade-in through the volume control', async () => {
    // Regression: fade-in once ramped to 3× what the volume slider set, so the
    // drone jumped down the moment you touched the volume. They must match.
    const d = await startDrone(pitchToMidi(9, 4), 440)
    const layerGains = ctx().gains.filter((g) =>
      g.gain.events.some((e) => e[0] === 'linearRampToValueAtTime'),
    )
    expect(layerGains.length).toBe(5)

    const rampTarget = (g: (typeof layerGains)[number]) =>
      (g.gain.events.find((e) => e[0] === 'linearRampToValueAtTime') as [string, number, number])[1]

    const fadeTargets = layerGains.map(rampTarget)

    d.setLevel(0.28) // the default level — should not change anything
    for (let i = 0; i < layerGains.length; i++) {
      const setEvents = layerGains[i].gain.events.filter((e) => e[0] === 'setTargetAtTime')
      const latest = setEvents[setEvents.length - 1] as [string, number, number, number]
      expect(latest[1]).toBeCloseTo(fadeTargets[i], 9)
    }
  })

  it('widens unison detuning as Body increases', async () => {
    const d = await startDrone(pitchToMidi(9, 4), 440)

    d.setBody(1)
    const wide = [...new Set(mains().map((o) => Math.round(o.detune.value * 10) / 10))].sort(
      (a, b) => a - b,
    )
    expect(wide[0]).toBeCloseTo(-6 * (1 + 1.4), 1) // −14.4 cents
    expect(wide[2]).toBeCloseTo(6 * (1 + 1.4), 1)

    d.setBody(0)
    const narrow = [...new Set(mains().map((o) => Math.round(o.detune.value * 100) / 100))].sort(
      (a, b) => a - b,
    )
    expect(narrow[0]).toBeCloseTo(-6, 2)
    expect(narrow[2]).toBeCloseTo(6, 2)
  })

  it('rebuilds cleanly with a new timbre', async () => {
    const d = await startDrone(pitchToMidi(9, 4), 440)
    d.setWaveform('sawtooth')
    const stillRunning = running()
    // 15 new sawtooth main voices + 5 fresh sine subs; old voices stopped.
    expect(stillRunning.filter((o) => o.type === 'sawtooth').length).toBe(15)
    expect(stillRunning.filter((o) => o.type === 'sine').length).toBe(5)
  })
})
