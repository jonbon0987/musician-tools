import { describe, it, expect, vi, afterEach } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, act, cleanup } from '@testing-library/react'
import { ActivityProvider, useActivity } from './activity'

afterEach(cleanup)

const wrapper = ({ children }: { children: ReactNode }) => (
  <ActivityProvider>{children}</ActivityProvider>
)

describe('activity context (concurrent-tools backbone)', () => {
  it('starts empty', () => {
    const { result } = renderHook(() => useActivity(), { wrapper })
    expect(result.current.activities).toEqual({})
  })

  it('registers, replaces, and clears a tool', () => {
    const { result } = renderHook(() => useActivity(), { wrapper })
    const stop = vi.fn()

    act(() => result.current.setActivity('drone', { label: 'Drone · A4', stop }))
    expect(result.current.activities.drone?.label).toBe('Drone · A4')

    act(() => result.current.setActivity('drone', { label: 'Drone · C4', stop }))
    expect(result.current.activities.drone?.label).toBe('Drone · C4')

    act(() => result.current.setActivity('drone', null))
    expect(result.current.activities.drone).toBeUndefined()
  })

  it('tracks several tools running at once', () => {
    const { result } = renderHook(() => useActivity(), { wrapper })
    act(() => {
      result.current.setActivity('drone', { label: 'Drone', stop: vi.fn() })
      result.current.setActivity('metronome', { label: 'Metro', stop: vi.fn() })
      result.current.setActivity('tuner', { label: 'Tuner', stop: vi.fn() })
    })
    expect(Object.keys(result.current.activities).sort()).toEqual(['drone', 'metronome', 'tuner'])
  })

  it('stopAll invokes every registered stop()', () => {
    const { result } = renderHook(() => useActivity(), { wrapper })
    const droneStop = vi.fn()
    const metroStop = vi.fn()
    act(() => {
      result.current.setActivity('drone', { label: 'Drone', stop: droneStop })
      result.current.setActivity('metronome', { label: 'Metro', stop: metroStop })
    })
    act(() => result.current.stopAll())
    expect(droneStop).toHaveBeenCalledTimes(1)
    expect(metroStop).toHaveBeenCalledTimes(1)
  })

  it('throws when used outside a provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => renderHook(() => useActivity())).toThrow(/ActivityProvider/)
    vi.restoreAllMocks()
  })
})
