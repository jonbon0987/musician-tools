import { describe, it, expect } from 'vitest'
import { ACCENT } from './metronome'
import {
  MAX_NUMERATOR,
  MIN_NUMERATOR,
  PRESETS,
  clampBpm,
  clampNumerator,
  nextAccentLevel,
  presetMatches,
  resizeAccents,
  tapTempo,
  tempoTerm,
} from './metronomeLogic'

// Build tap timestamps spaced `gapMs` apart, `count` taps total.
function taps(gapMs: number, count: number, start = 1000) {
  return Array.from({ length: count }, (_, i) => start + i * gapMs)
}

describe('tap tempo', () => {
  it('returns null before two taps', () => {
    expect(tapTempo([])).toBeNull()
    expect(tapTempo([1000])).toBeNull()
  })

  it('computes BPM from evenly spaced taps', () => {
    expect(tapTempo(taps(500, 4))).toBe(120) // 500 ms → 120 BPM
    expect(tapTempo(taps(1000, 3))).toBe(60) // 1000 ms → 60 BPM
    expect(tapTempo(taps(300, 5))).toBe(200) // 300 ms → 200 BPM
  })

  it('averages uneven taps', () => {
    // gaps 500 and 400 → avg 450 → 133 BPM
    expect(tapTempo([1000, 1500, 1900])).toBe(Math.round(60000 / 450))
  })

  it('ignores taps older than the window', () => {
    // A long-ago first tap should be dropped, leaving two 500 ms gaps → 120.
    const t = [0, 100, 5000, 5500, 6000]
    expect(tapTempo(t)).toBe(120)
  })

  it('rejects out-of-range tempos', () => {
    expect(tapTempo(taps(3000, 3))).toBeNull() // 20 BPM, below min
    expect(tapTempo(taps(100, 3))).toBeNull() // 600 BPM, above max
  })

  it('respects custom bounds and window', () => {
    // 3 s gaps = 20 BPM: needs a wider window than the 2 s default to be seen,
    // and a lower min to be accepted.
    expect(tapTempo(taps(3000, 2), { min: 10, windowMs: 5000 })).toBe(20)
    // With the default 2 s window, the slow taps fall outside it → null.
    expect(tapTempo(taps(3000, 2), { min: 10 })).toBeNull()
  })
})

describe('tempo terms', () => {
  it('names common tempos', () => {
    expect(tempoTerm(30)).toBe('Largo')
    expect(tempoTerm(72)).toBe('Adagio')
    expect(tempoTerm(100)).toBe('Andante')
    expect(tempoTerm(120)).toBe('Allegro')
    expect(tempoTerm(200)).toBe('Presto')
  })
})

describe('clamps', () => {
  it('clamps BPM to 30–300', () => {
    expect(clampBpm(10)).toBe(30)
    expect(clampBpm(999)).toBe(300)
    expect(clampBpm(128)).toBe(128)
  })
  it('clamps numerator to 1–16', () => {
    expect(clampNumerator(0)).toBe(MIN_NUMERATOR)
    expect(clampNumerator(99)).toBe(MAX_NUMERATOR)
    expect(clampNumerator(7)).toBe(7)
  })
})

describe('accent editing', () => {
  it('cycles normal → strong → off → normal', () => {
    expect(nextAccentLevel(ACCENT.NORMAL)).toBe(ACCENT.STRONG)
    expect(nextAccentLevel(ACCENT.STRONG)).toBe(ACCENT.OFF)
    expect(nextAccentLevel(ACCENT.OFF)).toBe(ACCENT.NORMAL)
  })

  it('grows the pattern, defaulting new beats to normal', () => {
    expect(resizeAccents([ACCENT.STRONG, ACCENT.NORMAL], 4)).toEqual([
      ACCENT.STRONG,
      ACCENT.NORMAL,
      ACCENT.NORMAL,
      ACCENT.NORMAL,
    ])
  })

  it('shrinks the pattern, keeping the leading accents', () => {
    expect(resizeAccents([ACCENT.STRONG, ACCENT.NORMAL, ACCENT.STRONG, ACCENT.NORMAL], 2)).toEqual([
      ACCENT.STRONG,
      ACCENT.NORMAL,
    ])
  })

  it('never leaves the downbeat silent', () => {
    expect(resizeAccents([ACCENT.OFF, ACCENT.NORMAL], 3)[0]).toBe(ACCENT.STRONG)
  })
})

describe('common-meter presets', () => {
  it('are internally consistent (accent length = numerator, downbeat strong)', () => {
    for (const p of PRESETS) {
      expect(p.accents.length).toBe(p.num)
      expect(p.accents[0]).toBe(ACCENT.STRONG)
      expect([2, 4, 8, 16]).toContain(p.den)
    }
  })

  it('gives compound meters their grouped accents', () => {
    const sixEight = PRESETS.find((p) => p.label === '6/8')!
    // Strong on beats 1 and 4 (0-indexed 0 and 3).
    expect(sixEight.accents[0]).toBe(ACCENT.STRONG)
    expect(sixEight.accents[3]).toBe(ACCENT.STRONG)
    expect(sixEight.accents[1]).toBe(ACCENT.NORMAL)
  })

  it('matches a preset only on an exact fit', () => {
    const p = PRESETS[0] // 4/4 S N N N
    expect(presetMatches(p, 4, 4, [ACCENT.STRONG, ACCENT.NORMAL, ACCENT.NORMAL, ACCENT.NORMAL])).toBe(
      true,
    )
    // Different accents → no match.
    expect(presetMatches(p, 4, 4, [ACCENT.STRONG, ACCENT.STRONG, ACCENT.NORMAL, ACCENT.NORMAL])).toBe(
      false,
    )
    // Different denominator → no match.
    expect(presetMatches(p, 4, 8, [ACCENT.STRONG, ACCENT.NORMAL, ACCENT.NORMAL, ACCENT.NORMAL])).toBe(
      false,
    )
  })
})
