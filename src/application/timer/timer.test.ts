import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Execution, LogRepo } from '@/domain/log'
import { dayKeyOf } from '@/domain/schedule'
import type { TimerRepo, TimerState } from '@/domain/timer'
import type { Workout } from '@/domain/workouts'
import { createTimerUseCases } from './timer'

function setup(initial: TimerState | undefined, workouts: Workout[] = []) {
  let state = initial
  const events: string[] = []
  const executions: Execution[] = []
  const timer: TimerRepo = {
    getTimer: async () => state,
    setTimer: async (s) => {
      events.push('set')
      state = s
    },
    deleteTimer: async () => {
      events.push('delete')
      state = undefined
    },
  }
  const log: LogRepo = {
    listExecutions: async () => [...executions],
    putExecution: async (e) => {
      events.push('record')
      executions.push(e)
    },
    deleteExecution: async (id) => {
      const index = executions.findIndex((e) => e.id === id)
      if (index !== -1) executions.splice(index, 1)
    },
  }
  const useCases = createTimerUseCases({ timer, workouts: { listWorkouts: async () => workouts }, log })
  return { useCases, events, executions, state: () => state }
}

const workout = (id: string, name: string): Workout => ({ id, name, slots: [], weekdays: [] })

afterEach(() => {
  vi.useRealTimers()
})

describe('createTimerUseCases', () => {
  it('startTimer stores the workout and the current timestamp', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-03T10:00:00.000Z'))
    const { useCases, state } = setup(undefined)

    const started = await useCases.startTimer('w1')

    expect(started).toEqual({ workoutId: 'w1', startedAt: Date.now() })
    expect(state()).toEqual({ workoutId: 'w1', startedAt: Date.now() })
  })

  it('startTimer overwrites a running timer', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-03T10:00:00.000Z'))
    const { useCases, state } = setup({ workoutId: 'w1', startedAt: 0 })

    await useCases.startTimer('w2')

    expect(state()).toEqual({ workoutId: 'w2', startedAt: Date.now() })
  })

  it('finishTimer returns null when no timer is running', async () => {
    const { useCases, events, executions } = setup(undefined)

    await expect(useCases.finishTimer()).resolves.toBeNull()
    expect(events).toEqual([])
    expect(executions).toEqual([])
  })

  it('finishTimer records an execution with the duration and workout name', async () => {
    vi.useFakeTimers()
    const startedAt = new Date('2026-12-03T10:00:00.000Z').getTime()
    vi.setSystemTime(new Date('2026-12-03T10:01:01.000Z'))
    const { useCases, executions } = setup({ workoutId: 'w1', startedAt }, [workout('w1', 'Upper body')])

    const execution = await useCases.finishTimer()

    expect(execution).toEqual({
      id: execution?.id,
      workoutId: 'w1',
      workoutName: 'Upper body',
      date: dayKeyOf(new Date()),
      durationSeconds: 61,
    })
    expect(executions).toEqual([execution])
  })

  it('finishTimer prefers the provided workout name over the repo lookup', async () => {
    const { useCases } = setup({ workoutId: 'w1', startedAt: Date.now() })

    const execution = await useCases.finishTimer(Date.now(), 'Atom name')

    expect(execution?.workoutName).toBe('Atom name')
  })

  it('finishTimer falls back to «Удалённая тренировка» for a missing workout', async () => {
    const { useCases } = setup({ workoutId: 'ghost', startedAt: Date.now() })

    const execution = await useCases.finishTimer()

    expect(execution?.workoutName).toBe('Удалённая тренировка')
  })

  it('finishTimer records the execution before deleting the timer', async () => {
    const { useCases, events, state } = setup({ workoutId: 'w1', startedAt: Date.now() })

    await useCases.finishTimer()

    expect(events).toEqual(['record', 'delete'])
    expect(state()).toBeUndefined()
  })

  it('pauseTimer freezes the clock at the pause moment and resumeTimer shifts startedAt', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-03T10:00:00.000Z'))
    const startedAt = Date.now()
    const { useCases, state } = setup({ workoutId: 'w1', startedAt })

    const paused = await useCases.pauseTimer()
    expect(paused).toEqual({ workoutId: 'w1', startedAt, pausedAt: Date.now() })

    vi.setSystemTime(new Date('2026-12-03T10:00:30.000Z'))
    const resumed = await useCases.resumeTimer()
    expect(resumed).toEqual({ workoutId: 'w1', startedAt: startedAt + 30_000 })
    expect(state()).toEqual(resumed)
  })

  it('pauseTimer keeps an already paused timer and resumeTimer ignores a running one', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-03T10:00:00.000Z'))
    const { useCases, state } = setup({ workoutId: 'w1', startedAt: 0 })

    await useCases.pauseTimer()
    await useCases.pauseTimer()
    expect(state()).toEqual({ workoutId: 'w1', startedAt: 0, pausedAt: Date.now() })

    await useCases.resumeTimer()
    await useCases.resumeTimer()

    expect(state()).toEqual({ workoutId: 'w1', startedAt: 0 })
  })

  it('finishTimer counts only the active time after a pause', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-03T10:00:00.000Z'))
    const startedAt = Date.now()
    const { useCases, executions } = setup({ workoutId: 'w1', startedAt, pausedAt: startedAt + 60_000 })

    await useCases.finishTimer()

    expect(executions[0]?.durationSeconds).toBe(60)
  })

  it('pauseTimer and resumeTimer return null when nothing is running', async () => {
    const { useCases } = setup(undefined)

    await expect(useCases.pauseTimer()).resolves.toBeNull()
    await expect(useCases.resumeTimer()).resolves.toBeNull()
  })

  it('saveTimerRun stores the run progress in the timer row', async () => {
    const { useCases, state } = setup({ workoutId: 'w1', startedAt: 0 })

    const updated = await useCases.saveTimerRun({
      marks: { done: [0], sets: { 0: 2 } },
      rest: { endsAt: 5000, paused: null },
    })

    expect(updated).toEqual({
      workoutId: 'w1',
      startedAt: 0,
      marks: { done: [0], sets: { 0: 2 } },
      rest: { endsAt: 5000, paused: null },
    })
    expect(state()).toEqual(updated)
  })

  it('saveTimerRun patches only the given part of the run progress', async () => {
    const { useCases, state } = setup({
      workoutId: 'w1',
      startedAt: 0,
      marks: { done: [0], sets: { 0: 2 } },
      rest: { endsAt: 5000, paused: null },
    })

    await useCases.saveTimerRun({ rest: { endsAt: null, paused: 30 } })

    expect(state()?.marks).toEqual({ done: [0], sets: { 0: 2 } })
    expect(state()?.rest).toEqual({ endsAt: null, paused: 30 })
  })

  it('saveTimerRun is a no-op when nothing is running', async () => {
    const { useCases, events } = setup(undefined)

    await useCases.saveTimerRun({ marks: { done: [], sets: {} } })

    expect(events).toEqual([])
  })

  it('resumeTimer keeps the slot marks and the rest of the run', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-03T10:00:00.000Z'))
    const startedAt = Date.now()
    const marks = { done: [0], sets: { 0: 2 } }
    const rest = { endsAt: 5000, paused: null }
    const { useCases, state } = setup({ workoutId: 'w1', startedAt, marks, rest })

    await useCases.pauseTimer()
    const resumed = await useCases.resumeTimer()

    expect(resumed?.marks).toEqual(marks)
    expect(resumed?.rest).toEqual(rest)
    expect(state()?.marks).toEqual(marks)
    expect(state()?.rest).toEqual(rest)
  })

  it('cancelTimer deletes the timer without recording an execution', async () => {
    const { useCases, events, executions, state } = setup({ workoutId: 'w1', startedAt: 0 })

    await useCases.cancelTimer()

    expect(state()).toBeUndefined()
    expect(events).toEqual(['delete'])
    expect(executions).toEqual([])
  })
})
