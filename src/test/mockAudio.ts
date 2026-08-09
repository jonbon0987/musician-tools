// A minimal but faithful mock of the Web Audio API for tests.
//
// It records the nodes that get created and every value/schedule call on their
// AudioParams, so tests can assert exactly which frequencies the drone/pitch
// pipe produce and when the metronome schedules its clicks — without any real
// audio hardware.

export type ParamEvent =
  | ['setValueAtTime', number, number]
  | ['linearRampToValueAtTime', number, number]
  | ['exponentialRampToValueAtTime', number, number]
  | ['setTargetAtTime', number, number, number]
  | ['cancelScheduledValues', number]

export class MockParam {
  value: number
  events: ParamEvent[] = []
  constructor(value: number) {
    this.value = value
  }
  setValueAtTime(v: number, t: number) {
    this.value = v
    this.events.push(['setValueAtTime', v, t])
    return this
  }
  linearRampToValueAtTime(v: number, t: number) {
    this.value = v
    this.events.push(['linearRampToValueAtTime', v, t])
    return this
  }
  exponentialRampToValueAtTime(v: number, t: number) {
    this.value = v
    this.events.push(['exponentialRampToValueAtTime', v, t])
    return this
  }
  setTargetAtTime(v: number, t: number, c: number) {
    this.value = v
    this.events.push(['setTargetAtTime', v, t, c])
    return this
  }
  cancelScheduledValues(t: number) {
    this.events.push(['cancelScheduledValues', t])
    return this
  }
}

export class MockOscillator {
  type = 'sine'
  frequency = new MockParam(440)
  detune = new MockParam(0)
  startTime: number | null = null
  stopTime: number | null = null
  constructor(private ctx: MockAudioContext) {}
  connect() {
    return this
  }
  disconnect() {}
  start(t = this.ctx.currentTime) {
    this.startTime = t
    this.ctx.oscillators.push(this)
  }
  stop(t = this.ctx.currentTime) {
    this.stopTime = t
  }
}

export class MockGain {
  gain = new MockParam(1)
  connect() {
    return this
  }
  disconnect() {}
}

export class MockBiquadFilter {
  type = 'lowpass'
  frequency = new MockParam(350)
  Q = new MockParam(1)
  connect() {
    return this
  }
  disconnect() {}
}

export class MockConvolver {
  buffer: unknown = null
  connect() {
    return this
  }
  disconnect() {}
}

export class MockAnalyser {
  fftSize = 2048
  connect() {
    return this
  }
  disconnect() {}
  getFloatTimeDomainData() {}
}

export class MockAudioContext {
  currentTime = 0
  sampleRate = 44100
  state: 'suspended' | 'running' = 'running'
  destination = {}
  oscillators: MockOscillator[] = []
  gains: MockGain[] = []

  createOscillator() {
    return new MockOscillator(this)
  }
  createGain() {
    const g = new MockGain()
    this.gains.push(g)
    return g
  }
  createBiquadFilter() {
    return new MockBiquadFilter()
  }
  createConvolver() {
    return new MockConvolver()
  }
  createAnalyser() {
    return new MockAnalyser()
  }
  createBuffer(_channels: number, length: number) {
    return { getChannelData: () => new Float32Array(length) }
  }
  createMediaStreamSource() {
    return { connect: () => {}, disconnect: () => {} }
  }
  resume() {
    this.state = 'running'
    return Promise.resolve()
  }

  /** Clear recorded nodes between tests. */
  reset() {
    this.oscillators = []
    this.gains = []
  }
}

/** Install the mock as the global AudioContext constructor. */
export function installMockAudio() {
  ;(globalThis as unknown as { AudioContext: unknown }).AudioContext = MockAudioContext
  if (typeof window !== 'undefined') {
    ;(window as unknown as { AudioContext: unknown }).AudioContext = MockAudioContext
  }
}
