import type { TimerState } from './timer.contract'

export function durationSeconds(s: TimerState, now: number): number {

  return Math.round(((s.pausedAt ?? now) - s.startedAt) / 1000)
}

export function isPaused(s: TimerState): boolean {
  return s.pausedAt !== undefined
}
