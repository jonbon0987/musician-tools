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

const MIN_RMS = 0.008 // ignore near-silence
const MIN_CLARITY = 0.9

export class Tuner {
  private analyser: AnalyserNode | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private stream: MediaStream | null = null
  // Backed by an explicit ArrayBuffer so the type matches what
  // AnalyserNode.getFloatTimeDomainData expects across TS lib versions.
  private buffer = new Float32Array(new ArrayBuffer(2048 * 4))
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
    this.analyser.fftSize = 2048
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

/** Normalized autocorrelation pitch detection. Returns freq in Hz or null. */
export function detectPitch(buf: Float32Array, sampleRate: number) {
  const size = buf.length

  let rms = 0
  for (let i = 0; i < size; i++) rms += buf[i] * buf[i]
  rms = Math.sqrt(rms / size)

  // Trim leading/trailing quiet samples to a stable window.
  let r1 = 0
  let r2 = size - 1
  const threshold = 0.2
  for (let i = 0; i < size / 2; i++) {
    if (Math.abs(buf[i]) < threshold) r1 = i
    else break
  }
  for (let i = 1; i < size / 2; i++) {
    if (Math.abs(buf[size - i]) < threshold) r2 = size - i
    else break
  }
  const trimmed = buf.subarray(r1, r2)
  const n = trimmed.length
  if (n < 2) return { freq: null, rms, clarity: 0 }

  const c = new Float32Array(n)
  for (let lag = 0; lag < n; lag++) {
    let sum = 0
    for (let i = 0; i < n - lag; i++) sum += trimmed[i] * trimmed[i + lag]
    c[lag] = sum
  }

  // Find the first dip past zero, then the highest peak after it.
  let d = 0
  while (d < n - 1 && c[d] > c[d + 1]) d++
  let maxVal = -1
  let maxLag = -1
  for (let lag = d; lag < n; lag++) {
    if (c[lag] > maxVal) {
      maxVal = c[lag]
      maxLag = lag
    }
  }
  if (maxLag <= 0) return { freq: null, rms, clarity: 0 }

  // Parabolic interpolation around the peak for sub-sample precision.
  const x0 = maxLag > 0 ? c[maxLag - 1] : c[maxLag]
  const x1 = c[maxLag]
  const x2 = maxLag < n - 1 ? c[maxLag + 1] : c[maxLag]
  const a = (x0 + x2 - 2 * x1) / 2
  const b = (x2 - x0) / 2
  const shift = a ? -b / (2 * a) : 0
  const period = maxLag + shift

  const clarity = c[0] > 0 ? maxVal / c[0] : 0
  const freq = sampleRate / period
  if (freq < 40 || freq > 2000) return { freq: null, rms, clarity }
  return { freq, rms, clarity }
}
