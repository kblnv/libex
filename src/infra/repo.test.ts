import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { Exercise } from '@/domain/exercises'
import type { Workout } from '@/domain/workouts'
import type { Assignment } from '@/domain/schedule'
import type { Execution } from '@/domain/log'
import type { Snapshot } from '@/domain/data'
import type { TimerState } from '@/domain/timer'

let db: (typeof import('./db'))['db']
let repo: typeof import('./repo')

beforeAll(async () => {
  // @ts-expect-error fake-indexeddb/auto ships typings outside its package exports map
  await import('fake-indexeddb/auto')
  db = (await import('./db')).db
  repo = await import('./repo')
})

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const exercise = (id: string): Exercise => ({ id, name: `ex-${id}`, description: '' })

const workout = (id: string, slots: Workout['slots']): Workout => ({
  id,
  name: `w-${id}`,
  slots,
  weekdays: [],
})

describe('repo', () => {
  it('roundtrips exercises and keeps workout slot order', async () => {
    const e = exercise('e1')
    await repo.putExercise(e)
    await expect(repo.listExercises()).resolves.toEqual([e])

    const w = workout('w1', [
      { exerciseId: 'e2', sets: 3, reps: 10 },
      { exerciseId: 'e1', sets: 4, seconds: 30 },
    ])
    await repo.putWorkout(w)
    await expect(repo.listWorkouts()).resolves.toEqual([w])
  })

  it('deleteExerciseCascade strips the exercise from all workouts, keeps other slots and executions', async () => {
    await repo.putExercise(exercise('e1'))
    await repo.putWorkout(
      workout('w1', [
        { exerciseId: 'e1', sets: 3 },
        { exerciseId: 'e2', sets: 4 },
      ]),
    )
    await repo.putWorkout(
      workout('w2', [
        { exerciseId: 'e3', sets: 5 },
        { exerciseId: 'e1', sets: 2 },
      ]),
    )
    const exec: Execution = { id: 'x1', workoutId: 'w1', workoutName: 'w-w1', date: '2026-12-03' }
    await repo.putExecution(exec)

    await repo.deleteExerciseCascade('e1')

    await expect(repo.listExercises()).resolves.toEqual([])
    await expect(repo.listWorkouts()).resolves.toEqual([
      workout('w1', [{ exerciseId: 'e2', sets: 4 }]),
      workout('w2', [{ exerciseId: 'e3', sets: 5 }]),
    ])
    await expect(repo.listExecutions()).resolves.toEqual([exec])
  })

  it('deleteExerciseCascade returns the refreshed workout list', async () => {
    await repo.putExercise(exercise('e1'))
    await repo.putWorkout(
      workout('w1', [
        { exerciseId: 'e1', sets: 3 },
        { exerciseId: 'e2', sets: 4 },
      ]),
    )
    await repo.putWorkout(workout('w2', [{ exerciseId: 'e3', sets: 5 }]))

    await expect(repo.deleteExerciseCascade('e1')).resolves.toEqual([
      workout('w1', [{ exerciseId: 'e2', sets: 4 }]),
      workout('w2', [{ exerciseId: 'e3', sets: 5 }]),
    ])
  })

  it('deleteWorkout removes the workout and its assignments, keeps executions', async () => {
    await repo.putWorkout(workout('w1', [{ exerciseId: 'e1', sets: 3 }]))
    await repo.putWorkout(workout('w2', [{ exerciseId: 'e1', sets: 3 }]))
    const a1: Assignment = { id: 'a1', workoutId: 'w1', date: '2026-12-03' }
    const a2: Assignment = { id: 'a2', workoutId: 'w2', date: '2026-12-04' }
    await repo.putAssignment(a1)
    await repo.putAssignment(a2)
    const exec: Execution = {
      id: 'x1',
      workoutId: 'w1',
      workoutName: 'w-w1',
      date: '2026-12-03',
      durationSeconds: 1800,
    }
    await repo.putExecution(exec)

    await repo.deleteWorkout('w1')

    await expect(repo.listWorkouts()).resolves.toEqual([workout('w2', [{ exerciseId: 'e1', sets: 3 }])])
    await expect(repo.listAssignments()).resolves.toEqual([a2])
    await expect(repo.listExecutions()).resolves.toEqual([exec])
  })

  it('returns empty arrays from every list on an empty DB', async () => {
    await expect(repo.listExercises()).resolves.toEqual([])
    await expect(repo.listWorkouts()).resolves.toEqual([])
    await expect(repo.listAssignments()).resolves.toEqual([])
    await expect(repo.listExecutions()).resolves.toEqual([])
  })

  it('stores and reads meta values', async () => {
    await expect(repo.getMeta('missing')).resolves.toBeUndefined()
    await repo.setMeta('k', { a: 1 })
    await expect(repo.getMeta('k')).resolves.toEqual({ a: 1 })
  })
})

describe('replaceAll', () => {
  it('replaceAll clears and refills all four tables', async () => {
    await repo.putExercise(exercise('stray'))
    await repo.putWorkout(workout('stray', []))
    await repo.putAssignment({ id: 'stray-a', workoutId: 'stray', date: '2026-01-01' })
    await repo.putExecution({ id: 'stray-x', workoutId: 'stray', workoutName: 'stray', date: '2026-01-01' })

    const snap: Snapshot = {
      exercises: [exercise('e1')],
      workouts: [workout('w1', [{ exerciseId: 'e1', sets: 3 }])],
      assignments: [{ id: 'a1', workoutId: 'w1', date: '2026-12-03' }],
      executions: [{ id: 'x1', workoutId: 'w1', workoutName: 'w-w1', date: '2026-12-03' }],
    }

    await repo.replaceAll(snap)

    await expect(repo.listExercises()).resolves.toEqual(snap.exercises)
    await expect(repo.listWorkouts()).resolves.toEqual(snap.workouts)
    await expect(repo.listAssignments()).resolves.toEqual(snap.assignments)
    await expect(repo.listExecutions()).resolves.toEqual(snap.executions)
  })
})

describe('timer', () => {
  it('getTimer returns undefined when no timer is stored', async () => {
    await expect(repo.getTimer()).resolves.toBeUndefined()
  })

  it('setTimer then getTimer round-trips the state', async () => {
    const state: TimerState = { workoutId: 'w1', startedAt: 1_700_000_000_000 }

    await repo.setTimer(state)

    await expect(repo.getTimer()).resolves.toEqual(state)
  })

  it('deleteTimer removes it', async () => {
    await repo.setTimer({ workoutId: 'w1', startedAt: 1 })

    await repo.deleteTimer()

    await expect(repo.getTimer()).resolves.toBeUndefined()
  })
})
