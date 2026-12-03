import type { DayKey } from '@/domain/schedule'

export interface Execution {
  id: string
  workoutId: string
  workoutName: string
  date: DayKey
  durationSeconds?: number
}

export interface LogRepo {
  listExecutions(): Promise<Execution[]>
  putExecution(e: Execution): Promise<void>
  deleteExecution(id: string): Promise<void>
}
