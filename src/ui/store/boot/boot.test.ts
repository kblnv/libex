import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Exercise } from '@/domain/exercises'
import type { Workout } from '@/domain/workouts'
import { db } from '@/infra'
import { loadAll } from './boot'
import { exercisesStore, saveExercise } from '@/ui/store/exercises'
import { executionsStore, recordExecution } from '@/ui/store/log'
import { assignmentsStore, assignWorkout } from '@/ui/store/schedule'
import { startTimer, timerStore } from '@/ui/store/timer'
import { saveWorkout, workoutsStore } from '@/ui/store/workouts'

const exercise = (id: string): Exercise => ({ id, name: `ex-${id}`, description: '' })
const workout = (id: string): Workout => ({ id, name: `w-${id}`, slots: [], weekdays: [] })

beforeEach(async () => {
  await db.delete()
  await db.open()
  exercisesStore.set([])
  workoutsStore.set([])
  assignmentsStore.set([])
  executionsStore.set([])
  timerStore.set(null)
  vi.useRealTimers()
})

describe('loadAll', () => {
  it('leaves all atoms empty on an empty database', async () => {
    await loadAll()

    expect(exercisesStore.get()).toEqual([])
    expect(workoutsStore.get()).toEqual([])
    expect(assignmentsStore.get()).toEqual([])
    expect(executionsStore.get()).toEqual([])
    expect(timerStore.get()).toBeNull()
  })

  it('populates all five atoms from the stored snapshot', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-03T10:00:00'))
    const startedAt = Date.now()

    await saveExercise(exercise('e1'))
    await saveWorkout(workout('w1'))
    await assignWorkout('w1', '2026-12-03')
    await recordExecution('w1')
    await startTimer('w1')

    exercisesStore.set([])
    workoutsStore.set([])
    assignmentsStore.set([])
    executionsStore.set([])
    timerStore.set(null)

    await loadAll()

    expect(exercisesStore.get()).toEqual([exercise('e1')])
    expect(workoutsStore.get()).toEqual([workout('w1')])
    expect(assignmentsStore.get()).toHaveLength(1)
    expect(executionsStore.get()).toHaveLength(1)
    expect(timerStore.get()).toEqual({ workoutId: 'w1', startedAt })

    vi.useRealTimers()
  })
})
