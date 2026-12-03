import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'

import type { Exercise } from '@/domain/exercises'
import type { Workout } from '@/domain/workouts'
import { db } from '@/infra'
import { loadAll } from '@/ui/store/boot'
import { exercisesStore, removeExercise, saveExercise } from './exercises.store'
import { assignmentsStore } from '@/ui/store/schedule'
import { saveWorkout, workoutsStore } from '@/ui/store/workouts'

const exercise = (id: string): Exercise => ({ id, name: `ex-${id}`, description: '' })

const workout = (id: string, slots: Workout['slots']): Workout => ({
  id,
  name: `w-${id}`,
  slots,
  weekdays: [],
})

beforeEach(async () => {
  await db.delete()
  await db.open()
  exercisesStore.set([])
  workoutsStore.set([])
  assignmentsStore.set([])
})

describe('exercises store', () => {
  it('saveExercise updates the atom and persists the exercise', async () => {
    const e = exercise('e1')

    await saveExercise(e)

    expect(exercisesStore.get()).toEqual([e])
    exercisesStore.set([])
    await loadAll()
    expect(exercisesStore.get()).toEqual([e])
  })

  it('removeExercise strips the exercise from workout slots and refreshes workoutsStore', async () => {
    await saveExercise(exercise('e1'))
    await saveExercise(exercise('e2'))
    await saveWorkout(
      workout('w1', [
        { exerciseId: 'e1', sets: 3 },
        { exerciseId: 'e2', sets: 4 },
      ]),
    )
    await loadAll()

    await removeExercise('e1')

    expect(exercisesStore.get()).toEqual([exercise('e2')])
    expect(workoutsStore.get()).toEqual([workout('w1', [{ exerciseId: 'e2', sets: 4 }])])
  })
})
