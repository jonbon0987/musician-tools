// A single shared AudioContext for the whole app, plus reusable voice
// builders. Browsers require the context to be resumed from a user gesture,
// so every "start" path calls `resume()` first.

export type Waveform = 'sine' | 'triangle' | 'sawtooth' | 'square'

let ctx: AudioContext | null = null
let master: GainNode | null = null
let reverb: ConvolverNode | null = null
let reverbSend: GainNode | null = null

function build(context: AudioContext) {
  const masterGain = context.createGain()
  masterGain.gain.value = 0.9
  masterGain.connect(context.destination)

  // A short synthetic hall built from decaying noise — gives drones and
  // pitch tones a little air without shipping an impulse-response file.
  const convolver = context.createConvolver()
  convolver.buffer = makeImpulseResponse(context, 2.4, 3.0)
  const send = context.createGain()
  send.gain.value = 0.18
  convolver.connect(send)
  send.connect(masterGain)

  master = masterGain
  reverb = convolver
  reverbSend = send
}

function makeImpulseResponse(context: AudioContext, seconds: number, decay: number) {
  const rate = context.sampleRate
  const length = Math.floor(rate * seconds)
  const impulse = context.createBuffer(2, length, rate)
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay)
    }
  }
  return impulse
}

export function getContext(): AudioContext {
  if (!ctx) {
    ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    build(ctx)
  }
  return ctx
}

export async function resume(): Promise<AudioContext> {
  const context = getContext()
  if (context.state === 'suspended') {
    await context.resume()
  }
  return context
}

export function getMaster(): GainNode {
  getContext()
  return master!
}

export function getReverb(): ConvolverNode {
  getContext()
  return reverb!
}

export function setReverbAmount(amount: number) {
  getContext()
  if (reverbSend) reverbSend.gain.value = Math.max(0, Math.min(1, amount)) * 0.5
}

const MASTER_LEVEL = 0.9

/**
 * Mute (or restore) everything sounding through the master bus — drone,
 * metronome, pitch pipe. The tuner reads from the microphone (input side), so
 * this silences playback without affecting tuning. Used to keep speaker bleed
 * out of the tuner's reading.
 */
export function setOutputMuted(muted: boolean) {
  getContext()
  if (!master) return
  const t = getContext().currentTime
  master.gain.setTargetAtTime(muted ? 0.0001 : MASTER_LEVEL, t, 0.02)
}

export function now(): number {
  return getContext().currentTime
}
