import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'

import { dayKeyOf } from '@/domain/schedule'
import type { Workout } from '@/domain/workouts'
import { db } from '@/infra'
import { loadAll } from '@/ui/store/boot'
import { exercisesStore } from '@/ui/store/exercises'
import { executionsStore, recordExecution } from './log.store'
import { workoutsStore } from '@/ui/store/workouts'

const workout = (id: string): Workout => ({
  id,
  name: `w-${id}`,
  slots: [{ exerciseId: 'e1', sets: 3 }],
  weekdays: [],
})

beforeEach(async () => {
  await db.delete()
  await db.open()
  exercisesStore.set([])
  workoutsStore.set([])
  executionsStore.set([])
})

describe('log store', () => {
  it('recordExecution appends an execution with today date, duration and a name snapshot', async () => {
    workoutsStore.set([workout('w1')])

    await recordExecution('w1', 120)

    const [exec] = executionsStore.get()
    expect(exec).toEqual({
      id: exec?.id,
      workoutId: 'w1',
      workoutName: 'w-w1',
      date: dayKeyOf(new Date()),
      durationSeconds: 120,
    })
    executionsStore.set([])
    await loadAll()
    expect(executionsStore.get()).toHaveLength(1)
  })

  it('recordExecution for a missing workout names it «Удалённая тренировка»', async () => {
    await recordExecution('ghost')

    const [exec] = executionsStore.get()
    expect(exec).toEqual({
      id: exec?.id,
      workoutId: 'ghost',
      workoutName: 'Удалённая тренировка',
      date: dayKeyOf(new Date()),
    })
    expect(exec).not.toHaveProperty('durationSeconds')
  })
})
