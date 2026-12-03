import Dexie, { type EntityTable } from 'dexie'
import type { Assignment } from '@/domain/schedule'
import type { Execution } from '@/domain/log'
import type { Exercise } from '@/domain/exercises'
import type { Workout } from '@/domain/workouts'

export const db = new Dexie('workouts') as Dexie & {
  exercises: EntityTable<Exercise, 'id'>
  workouts: EntityTable<Workout, 'id'>
  assignments: EntityTable<Assignment, 'id'>
  executions: EntityTable<Execution, 'id'>
  meta: EntityTable<{ key: string; value: unknown }, 'key'>
}

db.version(1).stores({
  exercises: 'id',
  workouts: 'id',
  assignments: 'id',
  executions: 'id',
  meta: 'key',
})
