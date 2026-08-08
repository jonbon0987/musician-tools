// Microphone tuner: capture input and estimate the fundamental frequency.
//
// We use normalized autocorrelation (an ACF/MPM-style approach). It's robust
// for sustained pitched sound — sung notes, winds, strings, brass — which is
// exactly what a rehearsal tuner sees. A confidence gate and RMS gate keep it
// from chasing noise between notes.

import { getContext, resume } from './engine'

export interface TunerReading {
  freq: number | null
  rms: number
  clarity: number // 0..1, autocorrelation peak strength
}

const MIN_RMS = 0.006 // ignore near-silence
const MIN_CLARITY = 0.6 // autocorrelation peak strength needed to trust a pitch
const MIN_FREQ = 40 // Hz — below low bass instruments
const MAX_FREQ = 2000 // Hz — above practical fundamentals we tune
const PEAK_RATIO = 0.9 // a peak this fraction of the max counts as the fundamental
const FFT_SIZE = 4096 // ~93 ms window — enough cycles for accurate low notes

export class Tuner {
  private analyser: AnalyserNode | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private stream: MediaStream | null = null
  // Backed by an explicit ArrayBuffer so the type matches what
  // AnalyserNode.getFloatTimeDomainData expects across TS lib versions.
  private buffer = new Float32Array(new ArrayBuffer(FFT_SIZE * 4))
  private raf = 0
  private onReading: ((r: TunerReading) => void) | null = null

  get isRunning() {
    return this.analyser !== null
  }

  async start(onReading: (r: TunerReading) => void) {
    this.onReading = onReading
    const ctx = await resume()
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        autoGainControl: false,
        noiseSuppression: false,
      },
    })
    this.source = ctx.createMediaStreamSource(this.stream)
    this.analyser = ctx.createAnalyser()
    this.analyser.fftSize = FFT_SIZE
    this.buffer = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4))
    this.source.connect(this.analyser)
    this.loop()
  }

  stop() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.source?.disconnect()
    this.analyser?.disconnect()
    this.stream?.getTracks().forEach((t) => t.stop())
    this.source = null
    this.analyser = null
    this.stream = null
  }

  private loop = () => {
    if (!this.analyser) return
    this.analyser.getFloatTimeDomainData(this.buffer)
    const { freq, rms, clarity } = detectPitch(this.buffer, getContext().sampleRate)
    this.onReading?.({
      freq: rms > MIN_RMS && clarity > MIN_CLARITY ? freq : null,
      rms,
      clarity,
    })
    this.raf = requestAnimationFrame(this.loop)
  }
}

/**
 * Autocorrelation pitch detection. Returns freq in Hz (or null) plus the
 * signal level and a 0..1 confidence.
 *
 * We correlate the whole window against delayed copies of itself; the delay
 * (lag) with the strongest match is the period, and freq = sampleRate / period.
 * We only search lags in the MIN_FREQ..MAX_FREQ band, which is both faster and
 * keeps harmonics near lag 0 from being mistaken for the fundamental.
 */
export function detectPitch(buf: Float32Array, sampleRate: number) {
  const size = buf.length

  let rms = 0
  for (let i = 0; i < size; i++) rms += buf[i] * buf[i]
  rms = Math.sqrt(rms / size)
  if (rms < 0.5 * MIN_RMS) return { freq: null, rms, clarity: 0 }

  const maxLag = Math.min(size - 1, Math.floor(sampleRate / MIN_FREQ))
  const minLag = Math.max(1, Math.floor(sampleRate / MAX_FREQ))

  // Autocorrelation for each lag we care about.
  const c = new Float32Array(maxLag + 1)
  for (let lag = 0; lag <= maxLag; lag++) {
    let sum = 0
    for (let i = 0; i < size - lag; i++) sum += buf[i] * buf[i + lag]
    c[lag] = sum
  }
  if (c[0] <= 0) return { freq: null, rms, clarity: 0 }

  // Walk past the strong zero-lag peak to the first dip.
  let d = 0
  while (d < maxLag && c[d] > c[d + 1]) d++
  const searchStart = Math.max(d, minLag)

  // Highest correlation peak in the band...
  let globalMax = -Infinity
  for (let lag = searchStart; lag <= maxLag; lag++) if (c[lag] > globalMax) globalMax = c[lag]
  if (globalMax <= 0) return { freq: null, rms, clarity: 0 }

  // ...but pick the FIRST local peak that reaches most of it. A tone's octave
  // shows up as an equally tall peak at twice the period; taking the earliest
  // strong peak keeps us on the fundamental instead of dropping an octave.
  const threshold = PEAK_RATIO * globalMax
  let peakLag = -1
  for (let lag = searchStart + 1; lag < maxLag; lag++) {
    if (c[lag] >= threshold && c[lag] >= c[lag - 1] && c[lag] > c[lag + 1]) {
      peakLag = lag
      break
    }
  }
  if (peakLag < 0) {
    for (let lag = searchStart; lag <= maxLag; lag++)
      if (c[lag] === globalMax) {
        peakLag = lag
        break
      }
  }
  if (peakLag <= 0) return { freq: null, rms, clarity: globalMax / c[0] }

  // Parabolic interpolation around the peak for sub-sample precision.
  const x1 = peakLag > 0 ? c[peakLag - 1] : c[peakLag]
  const x2 = c[peakLag]
  const x3 = peakLag < maxLag ? c[peakLag + 1] : c[peakLag]
  const a = (x1 + x3 - 2 * x2) / 2
  const b = (x3 - x1) / 2
  const shift = a ? -b / (2 * a) : 0
  const period = peakLag + shift

  const clarity = globalMax / c[0]
  const freq = sampleRate / period
  if (freq < MIN_FREQ || freq > MAX_FREQ) return { freq: null, rms, clarity }
  return { freq, rms, clarity }
}
