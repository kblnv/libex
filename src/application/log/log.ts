import type { DayKey } from '@/domain/schedule'
import type { Execution, LogRepo } from '@/domain/log'
import { buildExecution } from '@/domain/log'
import { dayKeyOf } from '@/domain/schedule'

export function createLogUseCases(repo: LogRepo) {
  return {
    async recordExecution(
      workoutId: string,
      workoutName: string | undefined,
      durationSeconds?: number,
      date?: DayKey,
    ): Promise<Execution> {

      const execution = buildExecution(
        workoutId,
        workoutName,
        date ?? dayKeyOf(new Date()),
        durationSeconds,
      )
      await repo.putExecution(execution)
      return execution
    },

    async removeExecution(id: string): Promise<void> {
      await repo.deleteExecution(id)
    },
  }
}
