import { describe, expect, it } from 'vitest'

import { durationSeconds } from './timer'

describe('durationSeconds', () => {
  it('returns whole seconds between startedAt and now', () => {
    expect(durationSeconds({ workoutId: 'w', startedAt: 1_000 }, 61_000)).toBe(60)
  })

  it('rounds sub-second remainders down', () => {
    expect(durationSeconds({ workoutId: 'w', startedAt: 0 }, 1_400)).toBe(1)
    expect(durationSeconds({ workoutId: 'w', startedAt: 0 }, 400)).toBe(0)
  })

  it('returns a negative duration when now is before startedAt', () => {
    expect(durationSeconds({ workoutId: 'w', startedAt: 61_000 }, 1_000)).toBe(-60)
  })

  it('freezes the duration at pausedAt while paused', () => {
    expect(durationSeconds({ workoutId: 'w', startedAt: 1_000, pausedAt: 31_000 }, 91_000)).toBe(30)
  })
})
