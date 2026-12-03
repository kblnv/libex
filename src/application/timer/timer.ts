import type { Execution, LogRepo } from '@/domain/log'
import { buildExecution } from '@/domain/log'
import { dayKeyOf } from '@/domain/schedule'
import type { RunMarks, RunRest, TimerRepo, TimerState } from '@/domain/timer'
import { durationSeconds, isPaused } from '@/domain/timer'
import type { WorkoutsRepo } from '@/domain/workouts'

export function createTimerUseCases(deps: {
  timer: TimerRepo
  workouts: Pick<WorkoutsRepo, 'listWorkouts'>
  log: LogRepo
}) {
  return {
    async startTimer(workoutId: string): Promise<TimerState> {
      const state: TimerState = { workoutId, startedAt: Date.now() }
      await deps.timer.setTimer(state)
      return state
    },

    async pauseTimer(): Promise<TimerState | null> {
      const state = await deps.timer.getTimer()
      if (!state || isPaused(state)) return state ?? null
      const paused: TimerState = { ...state, pausedAt: Date.now() }
      await deps.timer.setTimer(paused)
      return paused
    },

    async resumeTimer(): Promise<TimerState | null> {
      const state = await deps.timer.getTimer()
      if (!state || !isPaused(state)) return state ?? null
      const resumed: TimerState = {
        workoutId: state.workoutId,
        startedAt: state.startedAt + (Date.now() - state.pausedAt!),
        marks: state.marks,
        rest: state.rest,
      }
      await deps.timer.setTimer(resumed)
      return resumed
    },
    async finishTimer(now: number = Date.now(), workoutName?: string): Promise<Execution | null> {
      const state = await deps.timer.getTimer()
      if (!state) return null
      const workouts = await deps.workouts.listWorkouts()
      const workout = workouts.find((w) => w.id === state.workoutId)
      const execution = buildExecution(
        state.workoutId,
        workoutName ?? workout?.name,
        dayKeyOf(new Date(now)),
        durationSeconds(state, now),
      )
      await deps.log.putExecution(execution)
      await deps.timer.deleteTimer()
      return execution
    },

    async saveTimerRun(patch: { marks?: RunMarks; rest?: RunRest }): Promise<TimerState | null> {
      const state = await deps.timer.getTimer()
      if (!state) return null
      const updated: TimerState = { ...state }
      if (patch.marks !== undefined) updated.marks = patch.marks
      if (patch.rest !== undefined) updated.rest = patch.rest
      await deps.timer.setTimer(updated)
      return updated
    },

    async cancelTimer(): Promise<void> {
      await deps.timer.deleteTimer()
    },
  }
}
