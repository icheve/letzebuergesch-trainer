import { describe, expect, it } from 'vitest'
import { secondsRemaining } from './useCountdown'
describe('absolute-deadline countdown', () => {
  it('does not depend on render or transcript frequency', () => {
    const deadline = 120000
    expect(secondsRemaining(deadline, 0)).toBe(120)
    expect(secondsRemaining(deadline, 3200)).toBe(117)
    expect(secondsRemaining(deadline, 121000)).toBe(0)
  })
})
