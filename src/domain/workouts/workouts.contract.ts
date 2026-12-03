export interface Slot {
  exerciseId: string
  sets: number
  reps?: number
  seconds?: number
  restSeconds?: number
}

export interface Workout {
  id: string
  name: string
  slots: Slot[]
  weekdays: number[]

  pinned?: boolean
}

export interface WorkoutsRepo {
  listWorkouts(): Promise<Workout[]>
  putWorkout(w: Workout): Promise<void>
  deleteWorkout(id: string): Promise<void>
}
