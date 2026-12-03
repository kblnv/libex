import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Workout } from '@/domain/workouts'
import { db, getMeta, listExecutions } from '@/infra'
import { loadAll } from '@/ui/store/boot'
import { exercisesStore } from '@/ui/store/exercises'
import { executionsStore } from '@/ui/store/log'
import { elapsedSeconds, finishTimer, startTimer, timerStore } from './timer.store'
import { saveWorkout, workoutsStore } from '@/ui/store/workouts'

const workout = (id: string): Workout => ({ id, name: `w-${id}`, slots: [], weekdays: [] })

beforeEach(async () => {
  await db.delete()
  await db.open()
  exercisesStore.set([])
  workoutsStore.set([])
  executionsStore.set([])
  timerStore.set(null)
  vi.useRealTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('timer store', () => {
  it('without a running timer elapsedSeconds and finishTimer return null', async () => {
    expect(elapsedSeconds()).toBeNull()
    await expect(finishTimer()).resolves.toBeNull()
    expect(timerStore.get()).toBeNull()
  })

  it('startTimer stores the workout and the current timestamp', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-03T10:00:00'))
    const t0 = Date.now()

    await startTimer('w1')

    expect(timerStore.get()).toEqual({ workoutId: 'w1', startedAt: t0 })
    await expect(getMeta('timer')).resolves.toEqual({ workoutId: 'w1', startedAt: t0 })
    expect(elapsedSeconds(t0 + 5000)).toBe(5)

    expect(elapsedSeconds(t0 + 4999)).toBe(5)
  })

  it('finishTimer records an execution, clears the timer and persists it', async () => {
    await saveWorkout(workout('w1'))
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-03T10:00:00'))
    const t0 = Date.now()

    await startTimer('w1')
    const exec = await finishTimer(t0 + 300000)

    expect(exec).toMatchObject({
      workoutId: 'w1',
      workoutName: 'w-w1',
      date: '2026-12-03',
      durationSeconds: 300,
    })
    expect(timerStore.get()).toBeNull()
    expect(elapsedSeconds(t0 + 300000)).toBeNull()
    expect(executionsStore.get()).toEqual([exec])
    await expect(getMeta('timer')).resolves.toBeUndefined()
    await expect(listExecutions()).resolves.toEqual([
      {
        id: exec!.id,
        workoutId: 'w1',
        workoutName: 'w-w1',
        date: '2026-12-03',
        durationSeconds: 300,
      },
    ])

    executionsStore.set([])
    await loadAll()
    expect(timerStore.get()).toBeNull()
    expect(executionsStore.get()).toHaveLength(1)
  })

  it('finishTimer after midnight records the next day as the execution date', async () => {
    await saveWorkout(workout('w1'))
    vi.useFakeTimers({ toFake: ['Date'] })
    const t0 = Date.parse('2026-12-03T23:59:00')
    vi.setSystemTime(new Date(t0))
    await startTimer('w1')

    vi.setSystemTime(new Date(t0 + 120000))
    const exec = await finishTimer()

    expect(exec?.date).toBe('2026-12-04')
    expect(exec?.durationSeconds).toBe(120)
  })

  it('startTimer overwrites a running timer', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const t0 = Date.parse('2026-12-03T10:00:00')
    vi.setSystemTime(new Date(t0))
    await startTimer('w1')

    vi.setSystemTime(new Date(t0 + 10000))
    await startTimer('w2')

    expect(timerStore.get()).toEqual({ workoutId: 'w2', startedAt: t0 + 10000 })
  })

  it('loadAll restores a running timer', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-03T10:00:00'))
    const t0 = Date.now()

    await startTimer('w1')
    timerStore.set(null)
    await loadAll()

    expect(timerStore.get()).toEqual({ workoutId: 'w1', startedAt: t0 })
  })
})
