import { describe, expect, it } from 'vitest'

import type { Workout } from '@/domain/workouts'
import type { Assignment } from './schedule.contract'
import { addDays, dayKeyOf, isOneOffAssignment, weekdayOf, weekStartOf, workoutsForDate } from './schedule'

describe('dayKeyOf', () => {
  it('maps a local date to YYYY-MM-DD', () => {
    expect(dayKeyOf(new Date(2026, 11, 3))).toBe('2026-12-03')
  })
})

describe('weekStartOf', () => {
  it('maps Thursday 2026-12-03 to Monday of the same week', () => {
    expect(weekStartOf(new Date(2026, 11, 3))).toBe('2026-11-30')
  })

  it('maps Sunday to Monday of the same week', () => {
    expect(weekStartOf(new Date(2026, 11, 6))).toBe('2026-11-30')
  })
})

describe('addDays', () => {
  it('addDays("2026-11-30", 7) -> "2026-12-07"', () => {
    expect(addDays('2026-11-30', 7)).toBe('2026-12-07')
  })
})

describe('weekdayOf', () => {
  it('0=Mon..6=Sun: "2026-12-03" (Thu) -> 3', () => {
    expect(weekdayOf('2026-12-03')).toBe(3)
  })
})

describe('workoutsForDate', () => {
  const MON = '2026-11-30'
  const TUE = '2026-12-01'
  const WED = '2026-12-02'

  const wScheduled: Workout = { id: 'w-a', name: 'A', slots: [], weekdays: [0, 2] }
  const wNoSchedule: Workout = { id: 'w-b', name: 'B', slots: [], weekdays: [] }

  it('includes a workout with weekdays [0,2] on Mon and Wed but not Tue', () => {
    expect(workoutsForDate([wScheduled], [], MON)).toEqual([wScheduled])
    expect(workoutsForDate([wScheduled], [], WED)).toEqual([wScheduled])
    expect(workoutsForDate([wScheduled], [], TUE)).toEqual([])
  })

  it('adds a workout without a schedule via a one-off assignment', () => {
    const asg: Assignment = { id: 'asg-1', workoutId: 'w-b', date: TUE }
    expect(workoutsForDate([wScheduled, wNoSchedule], [asg], TUE)).toEqual([wNoSchedule])
  })

  it('lists a workout matching both schedule and assignment once', () => {
    const asg: Assignment = { id: 'asg-2', workoutId: 'w-a', date: MON }
    expect(workoutsForDate([wScheduled], [asg], MON)).toEqual([wScheduled])
  })

  it('preserves the input order', () => {
    const wMon: Workout = { id: 'w-c', name: 'C', slots: [], weekdays: [0] }
    expect(workoutsForDate([wMon, wScheduled], [], MON).map((w) => w.id)).toEqual(['w-c', 'w-a'])
  })
})

describe('isOneOffAssignment', () => {
  const TUE = '2026-12-01'
  const MON = '2026-11-30'
  const wTue: Workout = { id: 'w-a', name: 'A', slots: [], weekdays: [1] }
  const wNoSchedule: Workout = { id: 'w-b', name: 'B', slots: [], weekdays: [] }

  it('is true for an unscheduled workout assigned to the day', () => {
    const asg: Assignment = { id: 'a1', workoutId: 'w-b', date: TUE }
    expect(isOneOffAssignment([asg], wNoSchedule, TUE)).toBe(true)
  })

  it('is false when the workout is on the recurring weekday anyway', () => {
    const asg: Assignment = { id: 'a2', workoutId: 'w-a', date: TUE }
    expect(isOneOffAssignment([asg], wTue, TUE)).toBe(false)
  })

  it('is false for an assignment on another day', () => {
    const asg: Assignment = { id: 'a3', workoutId: 'w-b', date: TUE }
    expect(isOneOffAssignment([asg], wNoSchedule, MON)).toBe(false)
  })
})
