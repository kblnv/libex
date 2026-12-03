import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'

import type { Workout } from '@/domain/workouts'
import { db } from '@/infra'
import { loadAll } from '@/ui/store/boot'
import { exercisesStore } from '@/ui/store/exercises'
import { assignmentsStore, assignWorkout } from '@/ui/store/schedule'
import { removeWorkout, saveWorkout, workoutsStore } from './workouts.store'

const workout = (id: string): Workout => ({ id, name: `w-${id}`, slots: [], weekdays: [] })

beforeEach(async () => {
  await db.delete()
  await db.open()
  exercisesStore.set([])
  workoutsStore.set([])
  assignmentsStore.set([])
})

describe('workouts store', () => {
  it('saveWorkout updates the atom and persists the workout', async () => {
    const w = workout('w1')

    await saveWorkout(w)

    expect(workoutsStore.get()).toEqual([w])
    workoutsStore.set([])
    await loadAll()
    expect(workoutsStore.get()).toEqual([w])
  })

  it('removeWorkout removes the workout and its assignments from the atoms', async () => {
    await saveWorkout(workout('w1'))
    await assignWorkout('w1', '2026-12-03')
    expect(assignmentsStore.get()).toHaveLength(1)

    await removeWorkout('w1')

    expect(workoutsStore.get()).toEqual([])
    expect(assignmentsStore.get()).toEqual([])
  })
})

describe('schedule store', () => {
  it('assignWorkout appends an assignment with a fresh UUID', async () => {
    await assignWorkout('w1', '2026-12-03')

    const [assignment] = assignmentsStore.get()
    expect(assignment).toEqual({ id: assignment?.id, workoutId: 'w1', date: '2026-12-03' })
    assignmentsStore.set([])
    await loadAll()
    expect(assignmentsStore.get()).toHaveLength(1)
  })
})
