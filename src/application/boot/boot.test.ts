import { describe, expect, it } from 'vitest'

import type { Execution } from '@/domain/log'
import type { Assignment } from '@/domain/schedule'
import type { TimerState } from '@/domain/timer'
import type { Workout } from '@/domain/workouts'
import { loadSnapshot } from './boot'

const exercises = [{ id: 'e1', name: 'Pull-ups', description: '' }]
const workouts: Workout[] = [{ id: 'w1', name: 'Upper body', slots: [], weekdays: [0] }]
const assignments: Assignment[] = [{ id: 'a1', workoutId: 'w1', date: '2026-12-03' }]
const executions: Execution[] = [{ id: 'x1', workoutId: 'w1', workoutName: 'Upper body', date: '2026-12-03' }]

function fakeRepo(timer?: TimerState) {
  return {
    listExercises: async () => exercises,
    listWorkouts: async () => workouts,
    listAssignments: async () => assignments,
    listExecutions: async () => executions,
    getTimer: async () => timer,
  }
}

describe('loadSnapshot', () => {
  it('returns all snapshot lists and the timer state', async () => {
    const timer: TimerState = { workoutId: 'w1', startedAt: 1_000 }

    await expect(loadSnapshot(fakeRepo(timer))).resolves.toEqual({
      exercises,
      workouts,
      assignments,
      executions,
      timer,
    })
  })

  it('returns an undefined timer when none is running', async () => {
    const snapshot = await loadSnapshot(fakeRepo())

    expect(snapshot.timer).toBeUndefined()
  })
})
