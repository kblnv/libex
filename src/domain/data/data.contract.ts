import type { Exercise } from '@/domain/exercises'
import type { Workout } from '@/domain/workouts'
import type { Assignment } from '@/domain/schedule'
import type { Execution } from '@/domain/log'

export interface Snapshot {
  exercises: Exercise[]
  workouts: Workout[]
  assignments: Assignment[]
  executions: Execution[]
}

export interface DataRepo {
  replaceAll(snap: Snapshot): Promise<void>
  clearAll(): Promise<void>
}
