import type { ExercisesRepo } from '@/domain/exercises'
import type { LogRepo } from '@/domain/log'
import type { Snapshot } from '@/domain/data'
import type { ScheduleRepo } from '@/domain/schedule'
import type { TimerRepo, TimerState } from '@/domain/timer'
import type { WorkoutsRepo } from '@/domain/workouts'

export async function loadSnapshot(
  repo: Pick<ExercisesRepo, 'listExercises'> &
    Pick<WorkoutsRepo, 'listWorkouts'> &
    Pick<ScheduleRepo, 'listAssignments'> &
    Pick<LogRepo, 'listExecutions'> &
    Pick<TimerRepo, 'getTimer'>,
): Promise<Snapshot & { timer: TimerState | undefined }> {
  const [exercises, workouts, assignments, executions, timer] = await Promise.all([
    repo.listExercises(),
    repo.listWorkouts(),
    repo.listAssignments(),
    repo.listExecutions(),
    repo.getTimer(),
  ])
  return { exercises, workouts, assignments, executions, timer }
}
