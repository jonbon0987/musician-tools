// A sample-accurate metronome.
//
// setTimeout/setInterval drift badly, so we use the standard Web Audio
// "lookahead scheduler": a coarse timer wakes up often and schedules any
// clicks that fall inside the next lookahead window directly on the audio
// clock, where they fire with sample accuracy.

import { getContext, getMaster, resume } from './engine'

/** Per-beat accent level. */
export const ACCENT = { OFF: 0, NORMAL: 1, STRONG: 2 } as const
export type AccentLevel = (typeof ACCENT)[keyof typeof ACCENT]

// beatIndex within the measure, its accent level, and whether this tick is a
// subdivision (between beats) rather than a beat itself.
type BeatCallback = (beatIndex: number, level: AccentLevel, isSubdivision: boolean) => void

const LOOKAHEAD_MS = 25
const SCHEDULE_AHEAD = 0.1 // seconds

export class Metronome {
  bpm = 100
  /** Numerator — beats per measure. */
  beatsPerMeasure = 4
  /** Denominator — the note value that gets the beat (2, 4, 8, 16). The BPM is
   *  read as the tempo of this beat unit, matching how tempo marks are written
   *  (a note = a number), so the click rate is the BPM regardless of unit. */
  beatUnit = 4
  /** Clicks per beat: 1, 2, 3, 4. */
  subdivision = 1
  /** Accent level for each beat of the measure; index 0 is the downbeat. */
  accents: AccentLevel[] = [ACCENT.STRONG, ACCENT.NORMAL, ACCENT.NORMAL, ACCENT.NORMAL]

  private timer: number | null = null
  private nextNoteTime = 0
  private current = 0 // index within a measure, counting subdivisions
  private onBeat: BeatCallback | null = null
  private playing = false

  get isPlaying() {
    return this.playing
  }

  setCallback(cb: BeatCallback | null) {
    this.onBeat = cb
  }

  async start() {
    if (this.playing) return
    const ctx = await resume()
    this.playing = true
    this.current = 0
    this.nextNoteTime = ctx.currentTime + 0.05
    this.scheduler()
  }

  stop() {
    this.playing = false
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
  }

  private scheduler = () => {
    const ctx = getContext()
    while (this.nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD) {
      this.scheduleClick(this.current, this.nextNoteTime)
      this.advance()
    }
    if (this.playing) {
      this.timer = window.setTimeout(this.scheduler, LOOKAHEAD_MS)
    }
  }

  private advance() {
    const secondsPerBeat = 60 / this.bpm
    this.nextNoteTime += secondsPerBeat / this.subdivision
    this.current = (this.current + 1) % (this.beatsPerMeasure * this.subdivision)
  }

  private scheduleClick(index: number, time: number) {
    const beatIndex = Math.floor(index / this.subdivision)
    const isSubdivision = index % this.subdivision !== 0
    const level = isSubdivision ? ACCENT.NORMAL : this.accents[beatIndex] ?? ACCENT.NORMAL

    // A silent beat still advances the count and updates the display, but
    // makes no sound.
    const audible = isSubdivision || level !== ACCENT.OFF
    if (audible) {
      // Pitched wood-block-ish click: high strong beat, mid normal beat,
      // soft subdivision.
      const freq = isSubdivision ? 900 : level === ACCENT.STRONG ? 1600 : 1150
      const peak = isSubdivision ? 0.24 : level === ACCENT.STRONG ? 0.6 : 0.4

      const ctx = getContext()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = freq
      osc.type = 'square'
      osc.connect(gain)
      gain.connect(getMaster())

      gain.gain.setValueAtTime(0.0001, time)
      gain.gain.exponentialRampToValueAtTime(peak, time + 0.001)
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05)
      osc.start(time)
      osc.stop(time + 0.06)
    }

    // Fire the visual callback close to when the click sounds.
    if (this.onBeat) {
      const ctx = getContext()
      const reportLevel = isSubdivision
        ? ACCENT.NORMAL
        : (this.accents[beatIndex] ?? ACCENT.NORMAL)
      const delayMs = Math.max(0, (time - ctx.currentTime) * 1000)
      window.setTimeout(() => this.onBeat?.(beatIndex, reportLevel, isSubdivision), delayMs)
    }
  }
}
