// Pure, framework-free helpers for the metronome UI: tempo terms, tap-tempo
// estimation, accent-pattern editing, and the common-meter presets. Kept out
// of the React component so they can be unit-tested directly.

import { ACCENT, type AccentLevel } from './metronome'

export const MIN_BPM = 30
export const MAX_BPM = 300
export const MIN_NUMERATOR = 1
export const MAX_NUMERATOR = 16

const TEMPO_TERMS: [number, string][] = [
  [40, 'Largo'],
  [60, 'Adagio'],
  [76, 'Andante'],
  [108, 'Moderato'],
  [120, 'Allegro'],
  [156, 'Vivace'],
  [176, 'Presto'],
]

/** Italian tempo term for a BPM (rough, quarter-note based). */
export function tempoTerm(bpm: number): string {
  let term = TEMPO_TERMS[0][1]
  for (const [t, name] of TEMPO_TERMS) if (bpm >= t) term = name
  return term
}

export interface TapTempoOptions {
  min?: number
  max?: number
  windowMs?: number
}

/**
 * Estimate BPM from tap timestamps (ms). Uses only taps within `windowMs` of
 * the most recent one, averages the gaps, and rejects results outside
 * [min, max]. Returns null when there aren't enough usable taps.
 */
export function tapTempo(
  times: number[],
  { min = MIN_BPM, max = MAX_BPM, windowMs = 2000 }: TapTempoOptions = {},
): number | null {
  if (times.length < 2) return null
  const last = times[times.length - 1]
  const recent = times.filter((t) => last - t <= windowMs)
  if (recent.length < 2) return null

  let total = 0
  for (let i = 1; i < recent.length; i++) total += recent[i] - recent[i - 1]
  const avg = total / (recent.length - 1)
  if (avg <= 0) return null

  const bpm = Math.round(60000 / avg)
  if (bpm < min || bpm > max) return null
  return bpm
}

/** Cycle a beat's accent: normal → strong → off → normal. */
export function nextAccentLevel(level: AccentLevel): AccentLevel {
  const order: AccentLevel[] = [ACCENT.NORMAL, ACCENT.STRONG, ACCENT.OFF]
  const pos = order.indexOf(level)
  return order[(pos + 1) % order.length]
}

/**
 * Resize an accent pattern to `n` beats, keeping existing accents and
 * defaulting new beats to normal. The downbeat is never left silent.
 */
export function resizeAccents(prev: AccentLevel[], n: number): AccentLevel[] {
  const clamped = Math.max(MIN_NUMERATOR, Math.min(MAX_NUMERATOR, n))
  const next: AccentLevel[] = Array.from({ length: clamped }, (_, i) => prev[i] ?? ACCENT.NORMAL)
  if (next.length > 0 && next[0] === ACCENT.OFF) next[0] = ACCENT.STRONG
  return next
}

export function clampNumerator(n: number): number {
  return Math.max(MIN_NUMERATOR, Math.min(MAX_NUMERATOR, n))
}

export function clampBpm(bpm: number): number {
  return Math.max(MIN_BPM, Math.min(MAX_BPM, bpm))
}

export interface MeterPreset {
  label: string
  num: number
  den: number
  accents: AccentLevel[]
}

const S = ACCENT.STRONG
const N = ACCENT.NORMAL

/** Common meters, each with a musically sensible default accent pattern. */
export const PRESETS: MeterPreset[] = [
  { label: '4/4', num: 4, den: 4, accents: [S, N, N, N] },
  { label: '3/4', num: 3, den: 4, accents: [S, N, N] },
  { label: '2/4', num: 2, den: 4, accents: [S, N] },
  { label: '6/8', num: 6, den: 8, accents: [S, N, N, S, N, N] },
  { label: '9/8', num: 9, den: 8, accents: [S, N, N, S, N, N, S, N, N] },
  { label: '12/8', num: 12, den: 8, accents: [S, N, N, S, N, N, S, N, N, S, N, N] },
  { label: '5/4', num: 5, den: 4, accents: [S, N, N, S, N] },
  { label: '7/8', num: 7, den: 8, accents: [S, N, S, N, S, N, N] },
  { label: '5/8', num: 5, den: 8, accents: [S, N, N, S, N] },
  { label: '3/2', num: 3, den: 2, accents: [S, N, N] },
  { label: '2/2', num: 2, den: 2, accents: [S, N] },
]

export function presetMatches(p: MeterPreset, num: number, den: number, accents: AccentLevel[]) {
  return (
    p.num === num &&
    p.den === den &&
    p.accents.length === accents.length &&
    p.accents.every((a, i) => a === accents[i])
  )
}
