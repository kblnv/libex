import { atom } from 'nanostores'

import type { Execution } from '@/domain/log'
import type { DayKey } from '@/domain/schedule'
import { useCases } from '@/ui/store/composition'
import { workoutsStore } from '@/ui/store/workouts'

export const executionsStore = atom<Execution[]>([])

export async function removeExecution(id: string): Promise<void> {
  await useCases.log.removeExecution(id)
  executionsStore.set(executionsStore.get().filter((execution) => execution.id !== id))
}

export async function recordExecution(
  workoutId: string,
  durationSeconds?: number,
  date?: DayKey,
): Promise<void> {
  const workoutName = workoutsStore.get().find((workout) => workout.id === workoutId)?.name
  const execution = await useCases.log.recordExecution(workoutId, workoutName, durationSeconds, date)
  executionsStore.set([...executionsStore.get(), execution])
}
