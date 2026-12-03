import { useCases } from '@/ui/store/composition'
import { exercisesStore } from '@/ui/store/exercises'
import { executionsStore } from '@/ui/store/log'
import { assignmentsStore } from '@/ui/store/schedule'
import { timerStore } from '@/ui/store/timer'
import { workoutsStore } from '@/ui/store/workouts'

export async function loadAll(): Promise<void> {
  const snapshot = await useCases.snapshot()
  exercisesStore.set(snapshot.exercises)
  workoutsStore.set(snapshot.workouts)
  assignmentsStore.set(snapshot.assignments)
  executionsStore.set(snapshot.executions)
  timerStore.set(snapshot.timer ?? null)
}
