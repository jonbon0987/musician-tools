import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ActivityProvider } from '../activity'
import { Metronome } from './Metronome'

afterEach(cleanup)

function renderMetro() {
  return render(
    <ActivityProvider>
      <Metronome />
    </ActivityProvider>,
  )
}

const beatButtons = () => screen.getAllByRole('button', { name: /^Beat \d/ })

describe('Metronome component wiring', () => {
  it('defaults to four beats (4/4)', () => {
    renderMetro()
    expect(beatButtons()).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'Beat 1: accented' })).toBeTruthy()
  })

  it('applies a preset to beat count and accents (6/8)', async () => {
    const user = userEvent.setup()
    renderMetro()
    await user.click(screen.getByRole('button', { name: '6/8' }))
    expect(beatButtons()).toHaveLength(6)
    // Compound 6/8: strong on beats 1 and 4.
    expect(screen.getByRole('button', { name: 'Beat 1: accented' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Beat 4: accented' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Beat 2: normal' })).toBeTruthy()
  })

  it('cycles a beat accent on tap (normal → strong → silent)', async () => {
    const user = userEvent.setup()
    renderMetro()
    await user.click(screen.getByRole('button', { name: 'Beat 2: normal' }))
    expect(screen.getByRole('button', { name: 'Beat 2: accented' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Beat 2: accented' }))
    expect(screen.getByRole('button', { name: 'Beat 2: silent' })).toBeTruthy()
  })

  it('changes the beat count with the stepper', async () => {
    const user = userEvent.setup()
    renderMetro()
    await user.click(screen.getByRole('button', { name: 'More beats' }))
    expect(beatButtons()).toHaveLength(5)
    await user.click(screen.getByRole('button', { name: 'Fewer beats' }))
    await user.click(screen.getByRole('button', { name: 'Fewer beats' }))
    expect(beatButtons()).toHaveLength(3)
  })
})
