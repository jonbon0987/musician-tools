// Music-theory helpers shared across every tool.
// Frequencies are computed from a configurable A4 reference (default 440 Hz)
// using equal temperament, so changing concert pitch updates the whole app.

export const NOTE_NAMES = [
  'C',
  'C♯',
  'D',
  'D♯',
  'E',
  'F',
  'F♯',
  'G',
  'G♯',
  'A',
  'A♯',
  'B',
] as const

// Enharmonic flat spellings, index-aligned with NOTE_NAMES.
export const NOTE_NAMES_FLAT = [
  'C',
  'D♭',
  'D',
  'E♭',
  'E',
  'F',
  'G♭',
  'G',
  'A♭',
  'A',
  'B♭',
  'B',
] as const

export type PitchClass = (typeof NOTE_NAMES)[number]

/** MIDI note number for A4 (concert A). */
export const A4_MIDI = 69

/** Convert a MIDI note number to a frequency in Hz for a given A4 reference. */
export function midiToFreq(midi: number, a4 = 440): number {
  return a4 * Math.pow(2, (midi - A4_MIDI) / 12)
}

/** Convert a frequency to a (possibly fractional) MIDI note number. */
export function freqToMidi(freq: number, a4 = 440): number {
  return A4_MIDI + 12 * Math.log2(freq / a4)
}

/** MIDI number from a pitch class index (0 = C) and octave, scientific pitch notation. */
export function pitchToMidi(pitchClass: number, octave: number): number {
  // MIDI 0 is C-1, so C4 (middle C) is MIDI 60.
  return (octave + 1) * 12 + pitchClass
}

export interface NoteLabel {
  name: string
  octave: number
}

/** Human-readable label for a MIDI note, e.g. { name: 'A', octave: 4 }. */
export function midiToLabel(midi: number, useFlats = false): NoteLabel {
  const rounded = Math.round(midi)
  const pc = ((rounded % 12) + 12) % 12
  const octave = Math.floor(rounded / 12) - 1
  return {
    name: (useFlats ? NOTE_NAMES_FLAT : NOTE_NAMES)[pc],
    octave,
  }
}

/**
 * Nearest note and cents-off for a detected frequency.
 * Positive cents = sharp, negative = flat. Range roughly [-50, +50).
 */
export function analyzeFrequency(freq: number, a4 = 440) {
  const midiFloat = freqToMidi(freq, a4)
  const midi = Math.round(midiFloat)
  const cents = Math.round((midiFloat - midi) * 100)
  const label = midiToLabel(midi)
  return { midi, cents, freq, ...label }
}

// Common keys for the drone's chord/interval helpers.
export const CIRCLE_OF_FIFTHS: PitchClass[] = [
  'C',
  'G',
  'D',
  'A',
  'E',
  'B',
  'F♯',
  'C♯',
  'G♯',
  'D♯',
  'A♯',
  'F',
]
