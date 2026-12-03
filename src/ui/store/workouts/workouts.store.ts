import { atom } from 'nanostores'

import type { Workout } from '@/domain/workouts'
import { useCases } from '@/ui/store/composition'
import { assignmentsStore } from '@/ui/store/schedule'
import { upsert } from '@/ui/store/upsert'

export const workoutsStore = atom<Workout[]>([])

export async function saveWorkout(workout: Workout): Promise<void> {
  await useCases.workouts.saveWorkout(workout)
  workoutsStore.set(upsert(workoutsStore.get(), workout))
}

export async function removeWorkout(id: string): Promise<void> {
  await useCases.workouts.removeWorkout(id)
  workoutsStore.set(workoutsStore.get().filter((workout) => workout.id !== id))
  assignmentsStore.set(assignmentsStore.get().filter((assignment) => assignment.workoutId !== id))
}
