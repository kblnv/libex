import { describe, expect, it, vi } from 'vitest'

import type { Assignment, ScheduleRepo } from '@/domain/schedule'
import type { Workout, WorkoutsRepo } from '@/domain/workouts'
import { createWorkoutsUseCases } from './workouts'

const workout = (id: string, name = `w-${id}`): Workout => ({ id, name, slots: [], weekdays: [] })

function fakeRepo(workouts: Workout[] = [], assignments: Assignment[] = []) {
  const repo: WorkoutsRepo & ScheduleRepo = {
    listWorkouts: async () => [...workouts],
    putWorkout: async (w) => {
      const index = workouts.findIndex((x) => x.id === w.id)
      if (index === -1) workouts.push(w)
      else workouts[index] = w
    },
    deleteWorkout: async (id) => {
      const index = workouts.findIndex((w) => w.id === id)
      if (index !== -1) workouts.splice(index, 1)
    },
    listAssignments: async () => [...assignments],
    putAssignment: async (a) => {
      const index = assignments.findIndex((x) => x.id === a.id)
      if (index === -1) assignments.push(a)
      else assignments[index] = a
    },
    deleteAssignment: async (id) => {
      const index = assignments.findIndex((a) => a.id === id)
      if (index !== -1) assignments.splice(index, 1)
    },
  }
  return { repo, workouts, assignments }
}

describe('createWorkoutsUseCases', () => {
  it('saves a new workout', async () => {
    const { repo, workouts } = fakeRepo()

    await createWorkoutsUseCases(repo).saveWorkout(workout('w1'))

    expect(workouts).toEqual([workout('w1')])
  })

  it('saves an existing workout in place', async () => {
    const { repo, workouts } = fakeRepo([workout('w1')])

    await createWorkoutsUseCases(repo).saveWorkout(workout('w1', 'renamed'))

    expect(workouts).toEqual([workout('w1', 'renamed')])
  })

  it('removes the workout', async () => {
    const { repo, workouts } = fakeRepo([workout('w1'), workout('w2')])

    await createWorkoutsUseCases(repo).removeWorkout('w1')

    expect(workouts).toEqual([workout('w2')])
  })

  it('assigns a workout to a date with a fresh UUID', async () => {
    const id = '00000000-0000-4000-8000-000000000001'
    const spy = vi.spyOn(crypto, 'randomUUID').mockReturnValue(id)
    try {
      const { repo, assignments } = fakeRepo()

      const assignment = await createWorkoutsUseCases(repo).assignWorkout('w1', '2026-12-03')

      expect(assignment).toEqual({ id, workoutId: 'w1', date: '2026-12-03' })
      expect(assignments).toEqual([{ id, workoutId: 'w1', date: '2026-12-03' }])
    } finally {
      spy.mockRestore()
    }
  })

  it('removes an assignment by id', async () => {
    const { repo, assignments } = fakeRepo()
    const useCases = createWorkoutsUseCases(repo)

    const assignment = await useCases.assignWorkout('w1', '2026-12-03')
    await useCases.removeAssignment(assignment.id)

    expect(assignments).toEqual([])
  })

  it('moves an assignment to another date keeping its id', async () => {
    const { repo, assignments } = fakeRepo()
    const useCases = createWorkoutsUseCases(repo)

    const assignment = await useCases.assignWorkout('w1', '2026-12-03')
    await useCases.moveAssignment(assignment, '2026-12-05')

    expect(assignments).toEqual([{ id: assignment.id, workoutId: 'w1', date: '2026-12-05' }])
  })
})
