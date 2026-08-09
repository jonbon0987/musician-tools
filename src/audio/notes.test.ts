import { describe, it, expect } from 'vitest'
import {
  A4_MIDI,
  analyzeFrequency,
  freqToMidi,
  midiToFreq,
  midiToLabel,
  pitchToMidi,
} from './notes'

describe('note ↔ frequency math (equal temperament)', () => {
  it('anchors A4 to the concert-pitch reference', () => {
    expect(midiToFreq(A4_MIDI, 440)).toBe(440)
    expect(midiToFreq(A4_MIDI, 442)).toBe(442)
    expect(midiToFreq(A4_MIDI, 415)).toBe(415)
  })

  it('maps scientific pitch notation to the right MIDI numbers', () => {
    expect(pitchToMidi(0, 4)).toBe(60) // C4 = middle C
    expect(pitchToMidi(9, 4)).toBe(69) // A4 = concert A
    expect(pitchToMidi(0, 5)).toBe(72) // C5
  })

  it('produces the standard reference frequencies (A=440)', () => {
    const known: [number, number][] = [
      [pitchToMidi(0, 4), 261.6256], // C4
      [pitchToMidi(9, 3), 220.0], // A3
      [pitchToMidi(9, 4), 440.0], // A4
      [pitchToMidi(9, 5), 880.0], // A5
      [pitchToMidi(4, 4), 329.6276], // E4
      [pitchToMidi(7, 4), 391.9954], // G4
    ]
    for (const [midi, hz] of known) {
      expect(midiToFreq(midi)).toBeCloseTo(hz, 3)
    }
  })

  it('doubles frequency per octave', () => {
    for (let m = 40; m <= 80; m++) {
      expect(midiToFreq(m + 12)).toBeCloseTo(2 * midiToFreq(m), 6)
    }
  })

  it('uses a constant semitone ratio of 2^(1/12)', () => {
    const ratio = Math.pow(2, 1 / 12)
    for (let m = 50; m <= 75; m++) {
      expect(midiToFreq(m + 1) / midiToFreq(m)).toBeCloseTo(ratio, 10)
    }
  })

  it('uses the tempered perfect fifth (7 semitones) — what the drone stacks', () => {
    expect(midiToFreq(69 + 7) / midiToFreq(69)).toBeCloseTo(Math.pow(2, 7 / 12), 10)
  })

  it('round-trips freq → midi → freq', () => {
    for (let m = 33; m <= 96; m++) {
      expect(freqToMidi(midiToFreq(m))).toBeCloseTo(m, 6)
    }
  })

  it('labels notes correctly', () => {
    expect(midiToLabel(69)).toEqual({ name: 'A', octave: 4 })
    expect(midiToLabel(60)).toEqual({ name: 'C', octave: 4 })
    expect(midiToLabel(61)).toEqual({ name: 'C♯', octave: 4 })
    expect(midiToLabel(72)).toEqual({ name: 'C', octave: 5 })
  })
})

describe('analyzeFrequency (tuner cents math)', () => {
  it('reads exactly on pitch as 0 cents', () => {
    const r = analyzeFrequency(440)
    expect(r.name).toBe('A')
    expect(r.octave).toBe(4)
    expect(r.cents).toBe(0)
  })

  it('reports sharpness and flatness in cents', () => {
    // +10 cents sharp of A4
    const sharp = analyzeFrequency(440 * Math.pow(2, 10 / 1200))
    expect(sharp.name).toBe('A')
    expect(sharp.cents).toBe(10)

    // −25 cents flat of A4
    const flat = analyzeFrequency(440 * Math.pow(2, -25 / 1200))
    expect(flat.name).toBe('A')
    expect(flat.cents).toBe(-25)
  })

  it('snaps to the nearest note and respects concert pitch', () => {
    expect(analyzeFrequency(466.16).name).toBe('A♯') // A♯4
    // At A=442, a 442 Hz tone should read as A4, dead on.
    const r = analyzeFrequency(442, 442)
    expect(r.name).toBe('A')
    expect(r.cents).toBe(0)
  })
})
