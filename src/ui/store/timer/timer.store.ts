import { atom } from 'nanostores'

import type { Execution } from '@/domain/log'
import type { RunMarks, RunRest, TimerState } from '@/domain/timer'
import { durationSeconds } from '@/domain/timer'
import { useCases } from '@/ui/store/composition'
import { executionsStore } from '@/ui/store/log'
import { workoutsStore } from '@/ui/store/workouts'

export const timerStore = atom<TimerState | null>(null)

export function elapsedSeconds(now: number = Date.now()): number | null {
  const timer = timerStore.get()
  return timer === null ? null : durationSeconds(timer, now)
}

let timerQueue: Promise<unknown> = Promise.resolve()
function enqueue<T>(op: () => Promise<T>): Promise<T> {
  const next = timerQueue.then(op, op)
  timerQueue = next.catch(() => undefined)
  return next
}

export function startTimer(workoutId: string): Promise<void> {
  return enqueue(async () => {
    timerStore.set(await useCases.timer.startTimer(workoutId))
  })
}

export function pauseTimer(): Promise<void> {
  return enqueue(async () => {
    const state = await useCases.timer.pauseTimer()
    if (state) timerStore.set(state)
  })
}

export function resumeTimer(): Promise<void> {
  return enqueue(async () => {
    const state = await useCases.timer.resumeTimer()
    if (state) timerStore.set(state)
  })
}

export function finishTimer(now?: number): Promise<Execution | null> {
  return enqueue(async () => {
    const timer = timerStore.get()
    const workout = timer && workoutsStore.get().find((candidate) => candidate.id === timer.workoutId)
    const execution = await useCases.timer.finishTimer(now, workout?.name)
    timerStore.set(null)
    if (execution) executionsStore.set([...executionsStore.get(), execution])
    return execution
  })
}

export function cancelTimer(): Promise<void> {
  return enqueue(async () => {
    await useCases.timer.cancelTimer()
    timerStore.set(null)
  })
}

export function saveTimerRun(patch: { marks?: RunMarks; rest?: RunRest }): Promise<void> {
  return enqueue(async () => {
    const state = await useCases.timer.saveTimerRun(patch)
    if (state) timerStore.set(state)
  })
}
