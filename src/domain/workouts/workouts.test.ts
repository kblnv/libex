import { describe, expect, it } from 'vitest'
import type { Slot } from './workouts.contract'
import { plannedSeconds, remainingSeconds } from './workouts'

describe('plannedSeconds', () => {
  it('sums sets × (seconds + rest) per slot', () => {
    const slots: Slot[] = [
      { exerciseId: 'e1', sets: 2, seconds: 30, restSeconds: 15 },
      { exerciseId: 'e2', sets: 3, reps: 10 },
    ]

    expect(plannedSeconds(slots)).toBe(90)
  })

  it('counts rest of reps-only slots', () => {
    const slots: Slot[] = [
      { exerciseId: 'e1', sets: 3, reps: 10, restSeconds: 60 },
    ]

    expect(plannedSeconds(slots)).toBe(180)
  })

  it('is undefined when no slot carries time', () => {
    const slots: Slot[] = [
      { exerciseId: 'e1', sets: 3, reps: 10 },
      { exerciseId: 'e2', sets: 1 },
    ]

    expect(plannedSeconds(slots)).toBeUndefined()
    expect(plannedSeconds([])).toBeUndefined()
  })
})

describe('remainingSeconds', () => {
  const slots: Slot[] = [
    { exerciseId: 'e1', sets: 2, seconds: 30, restSeconds: 15 },
    { exerciseId: 'e2', sets: 3, reps: 10, restSeconds: 60 },
    { exerciseId: 'e3', sets: 1 },
  ]

  it('sums the plan of the not-yet-done slots', () => {
    expect(remainingSeconds(slots, new Set([0]))).toBe(180)
    expect(remainingSeconds(slots, new Set([0, 1]))).toBeUndefined()
  })

  it('is the full plan with nothing done and undefined when everything is done', () => {
    expect(remainingSeconds(slots, new Set())).toBe(270)
    expect(remainingSeconds(slots, new Set([0, 1, 2]))).toBeUndefined()
  })
})
