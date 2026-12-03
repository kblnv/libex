
export interface RunMarks {
  done: number[]
  sets: Record<number, number>

  skipped?: number[]
}

export interface RunRest {
  endsAt: number | null
  paused: number | null
}

export interface TimerState {
  workoutId: string
  startedAt: number

  pausedAt?: number

  marks?: RunMarks

  rest?: RunRest
}

export interface TimerRepo {
  getTimer(): Promise<TimerState | undefined>
  setTimer(s: TimerState): Promise<void>
  deleteTimer(): Promise<void>
}
