import { describe, expect, it, vi } from 'vitest'

import type { Assignment, DayKey } from '@/domain/schedule'
import { addDays, weekStartOf } from '@/domain/schedule'
import type { Workout } from '@/domain/workouts'
import type { Execution } from './log.contract'
import { allTimeTotals, averageMinutes, buildExecution, buildTimeline, dayStreak, executionMinutes, exerciseLastDates, exerciseUsage, exerciseWeeklyCounts, favoriteWorkout, longestStreak, recentTotals, totalSeconds, weeklyMinutes } from './log'

const workout = (id: string, name: string, weekdays: number[]): Workout => ({
  id,
  name,
  slots: [],
  weekdays,
})

const execution = (id: string, date: DayKey): Execution => ({
  id,
  workoutId: 'w-a',
  workoutName: 'A',
  date,
})

describe('buildTimeline', () => {
  it('includes both range boundaries', () => {
    const days = buildTimeline('2026-12-01', '2026-12-03', [], [], [])

    expect(days.map((day) => day.key)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03'])
  })

  it('empty days have no workouts and no executions', () => {
    expect(buildTimeline('2026-12-01', '2026-12-01', [], [], [])).toEqual([
      { key: '2026-12-01', scheduled: [], executions: [] },
    ])
  })

  it('executions land on their own day and foreign dates do not appear', () => {
    const days = buildTimeline('2026-12-01', '2026-12-02', [], [], [
      execution('e1', '2026-12-01'),
      execution('e2', '2026-12-02'),
      execution('e3', '2026-11-30'),
    ])

    expect(days.map((day) => day.executions.map((e) => e.id))).toEqual([['e1'], ['e2']])
  })

  it('a scheduled workout appears only on its weekdays', () => {
    const w = workout('w-a', 'A', [0, 2])
    const days = buildTimeline('2026-11-30', '2026-12-02', [w], [], [])

    expect(days.map((day) => day.scheduled)).toEqual([[w], [], [w]])
  })

  it('a one-off assignment adds a workout on its day', () => {
    const w = workout('w-b', 'B', [])
    const assignment: Assignment = { id: 'asg-1', workoutId: 'w-b', date: '2026-12-01' }
    const days = buildTimeline('2026-12-01', '2026-12-02', [w], [assignment], [])

    expect(days.map((day) => day.scheduled)).toEqual([[w], []])
  })

  it('a week from weekStartOf has 7 records starting on Monday', () => {
    const start = weekStartOf(new Date(2026, 11, 3))
    const days = buildTimeline(start, addDays(start, 6), [], [], [])

    expect(days).toHaveLength(7)
    expect(days[0]?.key).toBe('2026-11-30')
    expect(days[6]?.key).toBe('2026-12-06')
  })
})

describe('dayStreak', () => {
  it('counts consecutive days back from today', () => {
    const executions = [
      execution('e1', '2026-12-03'),
      execution('e2', '2026-12-02'),
      execution('e3', '2026-12-01'),
    ]

    expect(dayStreak(executions, '2026-12-03')).toBe(3)
  })

  it('today without an execution does not break the streak', () => {
    const executions = [execution('e1', '2026-12-02'), execution('e2', '2026-12-01')]

    expect(dayStreak(executions, '2026-12-03')).toBe(2)
  })

  it('stops at a gap', () => {
    const executions = [execution('e1', '2026-12-03'), execution('e2', '2026-12-01')]

    expect(dayStreak(executions, '2026-12-03')).toBe(1)
  })

  it('is zero when neither today nor yesterday had an execution', () => {
    expect(dayStreak([execution('e1', '2026-11-30')], '2026-12-03')).toBe(0)
    expect(dayStreak([], '2026-12-03')).toBe(0)
  })
})

describe('allTimeTotals', () => {
  it('counts executions and rounds total minutes', () => {
    const executions: Execution[] = [
      { id: 'e1', workoutId: 'w', workoutName: 'A', date: '2026-12-01', durationSeconds: 1800 },
      { id: 'e2', workoutId: 'w', workoutName: 'A', date: '2026-12-02', durationSeconds: 700 },
      { id: 'e3', workoutId: 'w', workoutName: 'A', date: '2026-12-03' },
    ]

    expect(allTimeTotals(executions)).toEqual({ count: 3, minutes: 42 })
  })

  it('is zero on empty history', () => {
    expect(allTimeTotals([])).toEqual({ count: 0, minutes: 0 })
  })
})

describe('recentTotals', () => {
  it('counts only executions inside the last 30 days and rounds minutes', () => {
    const executions: Execution[] = [
      { id: 'e1', workoutId: 'w', workoutName: 'A', date: '2026-12-03', durationSeconds: 1800 },
      { id: 'e2', workoutId: 'w', workoutName: 'A', date: '2026-11-10', durationSeconds: 700 },
      { id: 'e3', workoutId: 'w', workoutName: 'A', date: '2026-11-01', durationSeconds: 1200 },
      { id: 'e4', workoutId: 'w', workoutName: 'A', date: '2026-12-04', durationSeconds: 600 },
    ]

    expect(recentTotals(executions, '2026-12-04')).toEqual({ count: 3, minutes: 52 })
  })

  it('respects a custom window and the window start boundary', () => {
    const executions: Execution[] = [
      { id: 'e1', workoutId: 'w', workoutName: 'A', date: '2026-12-03', durationSeconds: 600 },
      { id: 'e2', workoutId: 'w', workoutName: 'A', date: '2026-12-02', durationSeconds: 600 },
    ]

    expect(recentTotals(executions, '2026-12-04', 7)).toEqual({ count: 2, minutes: 20 })

    expect(recentTotals(executions, '2026-12-04', 2)).toEqual({ count: 1, minutes: 10 })
  })

  it('is zero without executions in the window', () => {
    const executions: Execution[] = [
      { id: 'e1', workoutId: 'w', workoutName: 'A', date: '2026-01-01' },
    ]

    expect(recentTotals(executions, '2026-12-04')).toEqual({ count: 0, minutes: 0 })
  })
})

describe('weeklyMinutes', () => {
  const exec = (date: string, durationSeconds: number): Execution => ({
    id: `e-${date}`,
    workoutId: 'w',
    workoutName: 'A',
    date,
    durationSeconds,
  })

  it('sums minutes per week over six weeks, oldest first', () => {
    const executions = [
      exec('2026-10-29', 600), // пять недель назад
      exec('2026-11-02', 1200), // четыре недели назад (следующая неделя)
      exec('2026-11-30', 600), // текущая неделя
      exec('2026-12-02', 600), // текущая неделя
      exec('2026-09-01', 9999), // вне окна
    ]

    expect(weeklyMinutes(executions, '2026-12-03')).toEqual([10, 20, 0, 0, 0, 20])
  })

  it('rounds per week and is all zeros without executions', () => {
    expect(weeklyMinutes([exec('2026-11-30', 90), exec('2026-12-01', 90)], '2026-12-03')).toEqual([
      0, 0, 0, 0, 0, 3,
    ])
    expect(weeklyMinutes([], '2026-12-03')).toEqual([0, 0, 0, 0, 0, 0])
  })
})

describe('averageMinutes', () => {
  it('averages only executions with a recorded duration', () => {
    const executions: Execution[] = [
      { id: 'e1', workoutId: 'w', workoutName: 'A', date: '2026-12-01', durationSeconds: 1800 },
      { id: 'e2', workoutId: 'w', workoutName: 'A', date: '2026-12-02', durationSeconds: 600 },
      { id: 'e3', workoutId: 'w', workoutName: 'A', date: '2026-12-03' },
    ]

    expect(averageMinutes(executions)).toBe(20)
  })

  it('is zero without timed executions', () => {
    expect(averageMinutes([execution('e1', '2026-12-01')])).toBe(0)
    expect(averageMinutes([])).toBe(0)
  })
})

describe('favoriteWorkout', () => {
  it('returns the most frequent workout name', () => {
    const executions = [
      { ...execution('e1', '2026-12-01'), workoutName: 'A' },
      { ...execution('e2', '2026-12-02'), workoutName: 'B' },
      { ...execution('e3', '2026-12-03'), workoutName: 'A' },
    ]

    expect(favoriteWorkout(executions)).toBe('A')
  })

  it('returns undefined without executions', () => {
    expect(favoriteWorkout([])).toBeUndefined()
  })
})

describe('longestStreak', () => {
  it('counts the longest run of consecutive days across the whole history', () => {
    const executions = [
      execution('e1', '2026-12-01'),
      execution('e2', '2026-12-02'),
      execution('e3', '2026-12-03'),
      execution('e4', '2026-11-20'),
      execution('e5', '2026-11-21'),
    ]

    expect(longestStreak(executions)).toBe(3)
  })

  it('prefers an earlier streak over a later one', () => {
    const executions = [
      execution('e1', '2026-11-01'),
      execution('e2', '2026-11-02'),
      execution('e3', '2026-11-03'),
      execution('e4', '2026-12-01'),
      execution('e5', '2026-12-02'),
    ]

    expect(longestStreak(executions)).toBe(3)
  })

  it('counts duplicates on the same day once and is zero without executions', () => {
    expect(longestStreak([execution('e1', '2026-12-01'), execution('e2', '2026-12-01')])).toBe(1)
    expect(longestStreak([])).toBe(0)
  })
})

describe('exerciseWeeklyCounts', () => {
  const workout = (id: string, exerciseIds: string[]): Workout => ({
    id,
    name: id,
    slots: exerciseIds.map((exerciseId) => ({ exerciseId, sets: 1 })),
    weekdays: [],
  })

  const exec = (workoutId: string, date: string): Execution => ({
    id: `${workoutId}-${date}`,
    workoutId,
    workoutName: 'A',
    date,
  })

  const TODAY = '2026-12-03' // Thursday; current week starts 2026-11-30

  it('counts weeks oldest first, six weeks by default', () => {
    const workouts = [workout('w1', ['e1'])]
    const executions = [
      exec('w1', '2026-10-29'), // five weeks back
      exec('w1', '2026-11-02'), // four weeks back
      exec('w1', '2026-11-30'), // current week
      exec('w1', '2026-12-02'), // current week
    ]

    expect(exerciseWeeklyCounts(executions, workouts, 'e1', TODAY)).toEqual([1, 1, 0, 0, 0, 2])
  })

  it('ignores workouts without the exercise', () => {
    const workouts = [workout('w1', ['e1']), workout('w2', ['e2'])]
    const executions = [exec('w2', '2026-12-02')]

    expect(exerciseWeeklyCounts(executions, workouts, 'e1', TODAY)).toEqual([0, 0, 0, 0, 0, 0])
  })

  it('supports a custom window length', () => {
    const workouts = [workout('w1', ['e1'])]
    const executions = [exec('w1', '2026-12-03')]

    expect(exerciseWeeklyCounts(executions, workouts, 'e1', TODAY, 2)).toEqual([0, 1])
  })
})

describe('totalSeconds', () => {
  const exec = (id: string, date: string, durationSeconds?: number): Execution => ({
    id,
    workoutId: 'w-a',
    workoutName: 'A',
    date,
    ...(durationSeconds !== undefined ? { durationSeconds } : {}),
  })

  it('sums durations within the range and skips executions without duration', () => {
    const executions = [
      exec('e1', '2026-11-30', 1800),
      exec('e2', '2026-12-01', 600),
      exec('e3', '2026-12-02'),
      exec('e4', '2026-11-29', 9999),
      exec('e5', '2026-12-07', 9999),
    ]

    expect(totalSeconds(executions, '2026-11-30', '2026-12-06')).toBe(2400)
  })

  it('is zero on an empty range', () => {
    expect(totalSeconds([], '2026-11-30', '2026-12-06')).toBe(0)
  })
})

describe('exerciseUsage', () => {
  const workout = (id: string, exerciseIds: string[]): Workout => ({
    id,
    name: id,
    slots: exerciseIds.map((exerciseId) => ({ exerciseId, sets: 1 })),
    weekdays: [],
  })

  const exec = (workoutId: string, date: string): Execution => ({
    id: `${workoutId}-${date}`,
    workoutId,
    workoutName: 'A',
    date,
  })

  it('counts executions of workouts containing the exercise', () => {
    const workouts = [workout('w1', ['e1', 'e2']), workout('w2', ['e2'])]
    const executions = [exec('w1', '2026-12-01'), exec('w2', '2026-12-02'), exec('w-other', '2026-12-03')]

    expect(exerciseUsage(executions, workouts, 'e2')).toEqual({ count: 2, last: '2026-12-02' })
  })

  it('ignores workouts that do not include the exercise', () => {
    const workouts = [workout('w1', ['e2'])]

    expect(exerciseUsage([exec('w-other', '2026-12-01')], workouts, 'e2')).toEqual({
      count: 0,
      last: undefined,
    })
  })

  it('picks the latest date as last', () => {
    const workouts = [workout('w1', ['e1'])]

    expect(exerciseUsage([exec('w1', '2026-12-03'), exec('w1', '2026-11-01')], workouts, 'e1')).toEqual({
      count: 2,
      last: '2026-12-03',
    })
  })
})

describe('exerciseLastDates', () => {
  const workout = (id: string, exerciseIds: string[]): Workout => ({
    id,
    name: id,
    slots: exerciseIds.map((exerciseId) => ({ exerciseId, sets: 1 })),
    weekdays: [],
  })

  const exec = (workoutId: string, date: string): Execution => ({
    id: `${workoutId}-${date}`,
    workoutId,
    workoutName: 'A',
    date,
  })

  it('maps each exercise to the latest execution date of its workouts', () => {
    const workouts = [workout('w1', ['e1', 'e2']), workout('w2', ['e2'])]
    const executions = [exec('w1', '2026-12-01'), exec('w2', '2026-12-02'), exec('w-other', '2026-12-03')]

    expect(exerciseLastDates(workouts, executions)).toEqual({
      e1: '2026-12-01',
      e2: '2026-12-02',
    })
  })

  it('skips exercises without executions', () => {
    const workouts = [workout('w1', ['e1', 'e2'])]

    expect(exerciseLastDates(workouts, [exec('w1', '2026-12-01')])).toEqual({
      e1: '2026-12-01',
      e2: '2026-12-01',
    })
    expect(exerciseLastDates([], [exec('w1', '2026-12-01')])).toEqual({})
  })
})

describe('buildExecution', () => {
  it('assigns a fresh crypto.randomUUID() id', () => {
    const id = '00000000-0000-4000-8000-000000000001'
    const spy = vi.spyOn(crypto, 'randomUUID').mockReturnValue(id)
    try {
      expect(buildExecution('w-a', 'A', '2026-12-03').id).toBe(id)
      expect(spy).toHaveBeenCalledTimes(1)
    } finally {
      spy.mockRestore()
    }
  })

  it('falls back to «Удалённая тренировка» when the workout name is missing', () => {
    expect(buildExecution('ghost', undefined, '2026-12-03').workoutName).toBe('Удалённая тренировка')
  })

  it('keeps the provided workout name', () => {
    expect(buildExecution('w-a', 'Upper body', '2026-12-03').workoutName).toBe('Upper body')
  })

  it('omits durationSeconds when it is undefined', () => {
    const exec = buildExecution('w-a', 'A', '2026-12-03')
    expect(exec).not.toHaveProperty('durationSeconds')
  })

  it('stores durationSeconds when provided', () => {
    expect(buildExecution('w-a', 'A', '2026-12-03', 120).durationSeconds).toBe(120)
  })

  it('passes the date through unchanged', () => {
    expect(buildExecution('w-a', 'A', '2026-12-03').date).toBe('2026-12-03')
  })
})

describe('executionMinutes', () => {
  it('rounds seconds to minutes', () => {
    expect(executionMinutes({ id: 'e1', workoutId: 'w', workoutName: 'A', date: '2026-12-03', durationSeconds: 90 })).toBe(2)
  })

  it('shows no time for a missing or sub-minute measurement', () => {
    expect(executionMinutes({ id: 'e1', workoutId: 'w', workoutName: 'A', date: '2026-12-03' })).toBeUndefined()
    expect(executionMinutes({ id: 'e1', workoutId: 'w', workoutName: 'A', date: '2026-12-03', durationSeconds: 0 })).toBeUndefined()
    expect(executionMinutes({ id: 'e1', workoutId: 'w', workoutName: 'A', date: '2026-12-03', durationSeconds: 10 })).toBeUndefined()
  })
})
