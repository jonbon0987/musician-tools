import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { Metronome, ACCENT } from './metronome'
import { getContext } from './engine'
import type { MockAudioContext } from '../test/mockAudio'

const ctx = () => getContext() as unknown as MockAudioContext

/**
 * Drive the mock audio clock and the lookahead scheduler's timers together for
 * `seconds` of virtual time, then return the times at which clicks were
 * scheduled (in order) along with the click oscillators.
 */
async function run(m: Metronome, seconds: number) {
  ctx().reset()
  ctx().currentTime = 0
  await m.start()
  const stepSec = 0.01
  for (let elapsed = 0; elapsed < seconds; elapsed += stepSec) {
    ctx().currentTime += stepSec
    vi.advanceTimersByTime(stepSec * 1000)
  }
  m.stop()
  const clicks = [...ctx().oscillators].sort((a, b) => (a.startTime ?? 0) - (b.startTime ?? 0))
  return {
    clicks,
    times: clicks.map((o) => o.startTime as number),
  }
}

function deltas(times: number[]) {
  const d: number[] = []
  for (let i = 1; i < times.length; i++) d.push(times[i] - times[i - 1])
  return d
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('metronome timing', () => {
  it('spaces beats exactly 60/BPM apart', async () => {
    const m = new Metronome()
    m.bpm = 120 // 0.5 s per beat
    m.subdivision = 1
    const { times } = await run(m, 2.2)
    expect(times.length).toBeGreaterThanOrEqual(4)
    for (const d of deltas(times)) expect(d).toBeCloseTo(0.5, 6)
  })

  it('tracks tempo changes (90 and 200 BPM)', async () => {
    for (const [bpm, spb] of [
      [90, 60 / 90],
      [200, 60 / 200],
    ]) {
      const m = new Metronome()
      m.bpm = bpm
      m.subdivision = 1
      const { times } = await run(m, 2.2)
      for (const d of deltas(times)) expect(d).toBeCloseTo(spb, 6)
    }
  })

  it('divides each beat evenly for subdivisions', async () => {
    const m = new Metronome()
    m.bpm = 120 // beat = 0.5 s
    m.subdivision = 4 // → 0.125 s between clicks
    const { times } = await run(m, 1.6)
    for (const d of deltas(times)) expect(d).toBeCloseTo(0.125, 6)
  })
})

describe('metronome accents', () => {
  it('accents the downbeat and plays the rest normally (4/4)', async () => {
    const m = new Metronome()
    m.bpm = 240 // fast, to gather a couple of bars quickly (0.25 s/beat)
    m.beatsPerMeasure = 4
    m.subdivision = 1
    m.accents = [ACCENT.STRONG, ACCENT.NORMAL, ACCENT.NORMAL, ACCENT.NORMAL]
    const { clicks } = await run(m, 2.1)

    const freqs = clicks.map((o) => o.frequency.value)
    // Strong = 1600 Hz, normal = 1150 Hz. First full bar should read S N N N.
    expect(freqs.slice(0, 4)).toEqual([1600, 1150, 1150, 1150])
    // And it should repeat on the next downbeat.
    expect(freqs[4]).toBe(1600)
  })

  it('makes no sound on a silent (OFF) beat but keeps the timing', async () => {
    const m = new Metronome()
    m.bpm = 240 // 0.25 s/beat
    m.beatsPerMeasure = 3
    m.subdivision = 1
    m.accents = [ACCENT.STRONG, ACCENT.OFF, ACCENT.NORMAL]
    const { times, clicks } = await run(m, 1.6)

    // No click should land on beat 2 of any bar (t = 0.05 + 0.25, +0.75, ...).
    const beat0 = 0.05
    const silentBeatTimes = [beat0 + 0.25, beat0 + 0.75 + 0.25]
    for (const st of silentBeatTimes) {
      expect(times.some((t) => Math.abs(t - st) < 0.01)).toBe(false)
    }
    // The clicks that do sound are strong or normal, never a subdivision tone.
    for (const f of clicks.map((o) => o.frequency.value)) {
      expect([1600, 1150]).toContain(f)
    }
  })

  it('uses a distinct softer tone for subdivisions (900 Hz)', async () => {
    const m = new Metronome()
    m.bpm = 120
    m.beatsPerMeasure = 2
    m.subdivision = 2 // one subdivision click between each beat
    m.accents = [ACCENT.STRONG, ACCENT.NORMAL]
    const { clicks } = await run(m, 1.2)
    const freqs = clicks.map((o) => o.frequency.value)
    // Beats are 1600/1150; the in-between subdivision clicks are 900.
    expect(freqs).toContain(900)
    // Pattern within the first bar: strong beat, sub, normal beat, sub.
    expect(freqs.slice(0, 4)).toEqual([1600, 900, 1150, 900])
  })

  it('falls back to a normal click for beats beyond the accent pattern', async () => {
    const m = new Metronome()
    m.bpm = 240
    m.beatsPerMeasure = 4
    m.subdivision = 1
    m.accents = [ACCENT.STRONG, ACCENT.NORMAL] // shorter than the 4 beats
    const { clicks } = await run(m, 1.1)
    // Beats 3 and 4 have no entry → normal (1150).
    expect(clicks.map((o) => o.frequency.value).slice(0, 4)).toEqual([1600, 1150, 1150, 1150])
  })
})

describe('metronome beat unit', () => {
  it('reads BPM as the beat-unit tempo (denominator does not change click rate)', async () => {
    // 120 BPM in 3/4 and in 3/8 should click at the same 0.5 s spacing —
    // the beat unit is notation, the BPM is the pulse.
    const results: number[][] = []
    for (const den of [4, 8]) {
      const m = new Metronome()
      m.bpm = 120
      m.beatUnit = den
      m.subdivision = 1
      const { times } = await run(m, 2.2)
      results.push(deltas(times))
    }
    for (const d of [...results[0], ...results[1]]) expect(d).toBeCloseTo(0.5, 6)
  })
})
