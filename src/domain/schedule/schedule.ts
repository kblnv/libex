import type { Workout } from '@/domain/workouts'
import type { Assignment, DayKey } from './schedule.contract'

const pad = (n: number): string => String(n).padStart(2, '0')

function parseDayKey(k: DayKey): Date {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function dayKeyOf(d: Date): DayKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function weekStartOf(d: Date): DayKey {
  const wd = (d.getDay() + 6) % 7
  return dayKeyOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - wd))
}

export function addDays(k: DayKey, n: number): DayKey {
  const d = parseDayKey(k)
  d.setDate(d.getDate() + n)
  return dayKeyOf(d)
}

export function weekdayOf(k: DayKey): number {
  return (parseDayKey(k).getDay() + 6) % 7
}

export function isOneOffAssignment(assignments: Assignment[], workout: Workout, k: DayKey): boolean {
  if (!assignments.some((a) => a.date === k && a.workoutId === workout.id)) return false
  return !workout.weekdays.includes(weekdayOf(k))
}

export function workoutsForDate(workouts: Workout[], assignments: Assignment[], k: DayKey): Workout[] {
  const wd = weekdayOf(k)
  const assigned = new Set(assignments.filter((a) => a.date === k).map((a) => a.workoutId))
  return workouts.filter((w) => w.weekdays.includes(wd) || assigned.has(w.id))
}
