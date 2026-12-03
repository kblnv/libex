import { newId } from '@/domain/id'
import type { Assignment, DayKey } from '@/domain/schedule'
import { addDays, weekStartOf, workoutsForDate } from '@/domain/schedule'
import type { Workout } from '@/domain/workouts'
import type { Execution } from './log.contract'

export interface DayRecord {
  key: DayKey
  scheduled: Workout[]
  executions: Execution[]
}

export function buildTimeline(
  from: DayKey,
  to: DayKey,
  workouts: Workout[],
  assignments: Assignment[],
  executions: Execution[],
): DayRecord[] {
  const byDate = new Map<DayKey, Execution[]>()
  for (const execution of executions) {
    const list = byDate.get(execution.date)
    if (list) list.push(execution)
    else byDate.set(execution.date, [execution])
  }

  const days: DayRecord[] = []
  for (let key = from; key <= to; key = addDays(key, 1)) {
    days.push({
      key,
      scheduled: workoutsForDate(workouts, assignments, key),
      executions: byDate.get(key) ?? [],
    })
  }
  return days
}

export interface ExerciseUsage {
  count: number
  last: DayKey | undefined
}

export function exerciseUsage(
  executions: Execution[],
  workouts: Workout[],
  exerciseId: string,
): ExerciseUsage {
  const workoutIds = new Set(
    workouts
      .filter((workout) => workout.slots.some((slot) => slot.exerciseId === exerciseId))
      .map((workout) => workout.id),
  )
  const dates = executions
    .filter((execution) => workoutIds.has(execution.workoutId))
    .map((execution) => execution.date)
    .sort()
  return { count: dates.length, last: dates.at(-1) }
}

export function dayStreak(executions: Execution[], today: DayKey): number {  const done = new Set(executions.map((e) => e.date))

  let key = done.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (done.has(key)) {
    streak++
    key = addDays(key, -1)
  }
  return streak
}

export function totalSeconds(executions: Execution[], from: DayKey, to: DayKey): number {
  return executions
    .filter((e) => e.date >= from && e.date <= to)
    .reduce((sum, e) => sum + (e.durationSeconds ?? 0), 0)
}

export function allTimeTotals(executions: Execution[]): { count: number; minutes: number } {
  return {
    count: executions.length,
    minutes: Math.round(
      executions.reduce((sum, e) => sum + (e.durationSeconds ?? 0), 0) / 60,
    ),
  }
}

export function recentTotals(
  executions: Execution[],
  today: DayKey,
  days = 30,
): { count: number; minutes: number } {
  const from = addDays(today, -(days - 1))
  return {
    count: executions.filter((e) => e.date >= from && e.date <= today).length,
    minutes: Math.round(totalSeconds(executions, from, today) / 60),
  }
}

export function weeklyMinutes(executions: Execution[], today: DayKey, weeks = 6): number[] {
  const seconds = Array.from({ length: weeks }, () => 0)
  const currentStart = new Date(weekStartOf(new Date(today + 'T12:00:00')) + 'T12:00:00').valueOf()
  for (const e of executions) {
    const start = new Date(weekStartOf(new Date(e.date + 'T12:00:00')) + 'T12:00:00').valueOf()
    const index = weeks - 1 + Math.round((start - currentStart) / (7 * 86_400_000))
    if (index >= 0 && index < weeks) seconds[index]! += e.durationSeconds ?? 0
  }
  return seconds.map((s) => Math.round(s / 60))
}

export function averageMinutes(executions: Execution[]): number {
  const timed = executions.filter((e) => e.durationSeconds !== undefined)
  if (timed.length === 0) return 0
  return Math.round(timed.reduce((s, e) => s + (e.durationSeconds ?? 0), 0) / timed.length / 60)
}

export function favoriteWorkout(executions: Execution[]): string | undefined {
  const counts = new Map<string, number>()
  for (const e of executions) counts.set(e.workoutName, (counts.get(e.workoutName) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
}

export function longestStreak(executions: Execution[]): number {
  const dates = [...new Set(executions.map((e) => e.date))].sort()
  let longest = 0
  let run = 0
  let prev: DayKey | undefined
  for (const date of dates) {
    run = prev !== undefined && addDays(prev, 1) === date ? run + 1 : 1
    longest = Math.max(longest, run)
    prev = date
  }
  return longest
}

export function exerciseWeeklyCounts(
  executions: Execution[],
  workouts: Workout[],
  exerciseId: string,
  today: DayKey,
  weeks = 6,
): number[] {
  const workoutIds = new Set(
    workouts
      .filter((workout) => workout.slots.some((slot) => slot.exerciseId === exerciseId))
      .map((workout) => workout.id),
  )
  const counts = Array.from({ length: weeks }, () => 0)
  const currentStart = new Date(weekStartOf(new Date(today + 'T12:00:00')) + 'T12:00:00').valueOf()
  for (const execution of executions) {
    if (!workoutIds.has(execution.workoutId)) continue
    const start = new Date(weekStartOf(new Date(execution.date + 'T12:00:00')) + 'T12:00:00').valueOf()
    const offset = Math.round((start - currentStart) / (7 * 86_400_000))
    const index = weeks - 1 + offset
    if (index >= 0 && index < weeks) counts[index]! += 1
  }
  return counts
}

export function buildExecution(
  workoutId: string,
  workoutName: string | undefined,
  date: DayKey,
  durationSeconds?: number,
): Execution {
  return {
    id: newId(),
    workoutId,
    workoutName: workoutName ?? 'Удалённая тренировка',
    date,
    ...(durationSeconds !== undefined ? { durationSeconds } : {}),
  }
}

export function exerciseLastDates(
  workouts: Workout[],
  executions: Execution[],
): Record<string, DayKey> {
  const lastByWorkout = new Map<string, DayKey>()
  for (const execution of executions) {
    const known = lastByWorkout.get(execution.workoutId)
    if (!known || execution.date > known) lastByWorkout.set(execution.workoutId, execution.date)
  }
  const result: Record<string, DayKey> = {}
  for (const workout of workouts) {
    const date = lastByWorkout.get(workout.id)
    if (!date) continue
    for (const slot of workout.slots) {
      if (!result[slot.exerciseId] || date > result[slot.exerciseId]!) {
        result[slot.exerciseId] = date
      }
    }
  }
  return result
}

export function executionMinutes(execution: Execution): number | undefined {
  const minutes = execution.durationSeconds ? Math.round(execution.durationSeconds / 60) : 0
  return minutes > 0 ? minutes : undefined
}
