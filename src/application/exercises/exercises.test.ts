import { describe, expect, it } from 'vitest'

import type { Exercise, ExercisesRepo } from '@/domain/exercises'
import type { Workout } from '@/domain/workouts'
import { createExercisesUseCases } from './exercises'

const exercise = (id: string): Exercise => ({ id, name: `ex-${id}`, description: '' })

const workout = (id: string, slots: Workout['slots']): Workout => ({
  id,
  name: `w-${id}`,
  slots,
  weekdays: [],
})

function fakeRepo(exercises: Exercise[], workouts: Workout[]): ExercisesRepo {
  return {
    listExercises: async () => exercises.map((e) => ({ ...e })),
    putExercise: async (e) => {
      const index = exercises.findIndex((x) => x.id === e.id)
      if (index === -1) exercises.push(e)
      else exercises[index] = e
    },
    deleteExerciseCascade: async (id) => {
      const index = exercises.findIndex((e) => e.id === id)
      if (index !== -1) exercises.splice(index, 1)
      const refreshed = workouts.map((w) => ({ ...w, slots: w.slots.filter((s) => s.exerciseId !== id) }))
      workouts.splice(0, workouts.length, ...refreshed)
      return refreshed
    },
  }
}

describe('createExercisesUseCases', () => {
  it('saves a new exercise through the repo', async () => {
    const repo = fakeRepo([], [])

    await createExercisesUseCases(repo).saveExercise(exercise('e1'))

    await expect(repo.listExercises()).resolves.toEqual([exercise('e1')])
  })

  it('saves an existing exercise in place', async () => {
    const repo = fakeRepo([exercise('e1')], [])

    await createExercisesUseCases(repo).saveExercise({ id: 'e1', name: 'renamed', description: '' })

    await expect(repo.listExercises()).resolves.toEqual([{ id: 'e1', name: 'renamed', description: '' }])
  })

  it('removes the exercise and returns the workouts refreshed by the cascade', async () => {
    const repo = fakeRepo(
      [exercise('e1'), exercise('e2')],
      [workout('w1', [{ exerciseId: 'e1', sets: 3 }, { exerciseId: 'e2', sets: 4 }])],
    )

    const result = await createExercisesUseCases(repo).removeExercise('e1')

    expect(result.workouts).toEqual([workout('w1', [{ exerciseId: 'e2', sets: 4 }])])
    await expect(repo.listExercises()).resolves.toEqual([exercise('e2')])
  })
})
