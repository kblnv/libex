import { atom } from 'nanostores'

import type { Exercise } from '@/domain/exercises'
import { useCases } from '@/ui/store/composition'
import { workoutsStore } from '@/ui/store/workouts'
import { upsert } from '@/ui/store/upsert'

export const exercisesStore = atom<Exercise[]>([])

export async function saveExercise(exercise: Exercise): Promise<void> {
  await useCases.exercises.saveExercise(exercise)
  exercisesStore.set(upsert(exercisesStore.get(), exercise))
}

export async function removeExercise(id: string): Promise<void> {
  const { workouts } = await useCases.exercises.removeExercise(id)
  exercisesStore.set(exercisesStore.get().filter((exercise) => exercise.id !== id))
  workoutsStore.set(workouts)
}
