import { atom } from 'nanostores'

import type { Assignment, DayKey } from '@/domain/schedule'
import { useCases } from '@/ui/store/composition'

export const assignmentsStore = atom<Assignment[]>([])

export async function assignWorkout(workoutId: string, date: DayKey): Promise<void> {
  const assignment = await useCases.workouts.assignWorkout(workoutId, date)
  assignmentsStore.set([...assignmentsStore.get(), assignment])
}

export async function removeAssignment(id: string): Promise<void> {
  await useCases.workouts.removeAssignment(id)
  assignmentsStore.set(assignmentsStore.get().filter((a) => a.id !== id))
}

export async function moveAssignment(id: string, date: DayKey): Promise<void> {
  const assignment = assignmentsStore.get().find((a) => a.id === id)
  if (!assignment) return
  await useCases.workouts.moveAssignment(assignment, date)
  assignmentsStore.set(assignmentsStore.get().map((a) => (a.id === id ? { ...a, date } : a)))
}
