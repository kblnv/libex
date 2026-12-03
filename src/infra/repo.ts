import { db } from './db'
import type { Exercise } from '@/domain/exercises'
import type { Workout } from '@/domain/workouts'
import type { Assignment } from '@/domain/schedule'
import type { Execution } from '@/domain/log'
import type { Snapshot } from '@/domain/data'
import type { TimerState } from '@/domain/timer'

export async function listExercises(): Promise<Exercise[]> {
  return db.exercises.toArray()
}

export async function putExercise(e: Exercise): Promise<void> {
  await db.exercises.put(e)
}

export async function deleteExerciseCascade(id: string): Promise<Workout[]> {
  await db.transaction('rw', db.exercises, db.workouts, async () => {
    await db.exercises.delete(id)
    await db.workouts.toCollection().modify((w) => {
      w.slots = w.slots.filter((s) => s.exerciseId !== id)
    })
  })
  return listWorkouts()
}

export async function listWorkouts(): Promise<Workout[]> {
  return db.workouts.toArray()
}

export async function putWorkout(w: Workout): Promise<void> {
  await db.workouts.put(w)
}

export async function deleteWorkout(id: string): Promise<void> {
  await db.transaction('rw', db.workouts, db.assignments, async () => {
    await db.workouts.delete(id)
    await db.assignments.filter((a) => a.workoutId === id).delete()
  })
}

export async function listAssignments(): Promise<Assignment[]> {
  return db.assignments.toArray()
}

export async function putAssignment(a: Assignment): Promise<void> {
  await db.assignments.put(a)
}

export async function deleteAssignment(id: string): Promise<void> {
  await db.assignments.delete(id)
}

export async function listExecutions(): Promise<Execution[]> {
  return db.executions.toArray()
}

export async function putExecution(e: Execution): Promise<void> {
  await db.executions.put(e)
}

export async function deleteExecution(id: string): Promise<void> {
  await db.executions.delete(id)
}

export async function getMeta(key: string): Promise<unknown | undefined> {
  return (await db.meta.get(key))?.value
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value })
}

export async function getTimer(): Promise<TimerState | undefined> {
  return (await db.meta.get('timer'))?.value as TimerState | undefined
}

export async function setTimer(s: TimerState): Promise<void> {
  await db.meta.put({ key: 'timer', value: s })
}

export async function deleteTimer(): Promise<void> {
  await db.meta.delete('timer')
}

export async function clearAll(): Promise<void> {
  await db.transaction('rw', db.exercises, db.workouts, db.assignments, db.executions, db.meta, async () => {
    await Promise.all([
      db.exercises.clear(),
      db.workouts.clear(),
      db.assignments.clear(),
      db.executions.clear(),
      db.meta.clear(),
    ])
  })
}

export async function replaceAll(snap: Snapshot): Promise<void> {
  await db.transaction('rw', db.exercises, db.workouts, db.assignments, db.executions, async () => {
    await Promise.all([
      db.exercises.clear(),
      db.workouts.clear(),
      db.assignments.clear(),
      db.executions.clear(),
    ])
    await Promise.all([
      db.exercises.bulkPut(snap.exercises),
      db.workouts.bulkPut(snap.workouts),
      db.assignments.bulkPut(snap.assignments),
      db.executions.bulkPut(snap.executions),
    ])
  })
}
