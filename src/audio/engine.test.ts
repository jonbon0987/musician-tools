import { describe, it, expect } from 'vitest'
import {
  getContext,
  getMaster,
  getReverb,
  now,
  resume,
  setOutputMuted,
  setReverbAmount,
} from './engine'

describe('audio engine', () => {
  it('shares a single AudioContext', () => {
    expect(getContext()).toBe(getContext())
  })

  it('resumes a suspended context', async () => {
    const ctx = getContext()
    ;(ctx as unknown as { state: string }).state = 'suspended'
    const resumed = await resume()
    expect(resumed.state).toBe('running')
  })

  it('exposes a master bus and a reverb node', () => {
    expect(getMaster()).toBeTruthy()
    expect(getMaster().gain).toBeTruthy()
    expect(getReverb()).toBeTruthy()
  })

  it('mutes and restores the master output (tuner mute path)', () => {
    setOutputMuted(true)
    expect(getMaster().gain.value).toBeLessThan(0.01)

    setOutputMuted(false)
    expect(getMaster().gain.value).toBeGreaterThan(0.5)
  })

  it('accepts any reverb amount without throwing (clamped)', () => {
    expect(() => {
      setReverbAmount(-5)
      setReverbAmount(0.3)
      setReverbAmount(99)
    }).not.toThrow()
  })

  it('reports the current time', () => {
    const ctx = getContext() as unknown as { currentTime: number }
    ctx.currentTime = 12.5
    expect(now()).toBe(12.5)
  })
})
