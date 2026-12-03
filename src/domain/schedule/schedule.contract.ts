export type DayKey = string

export interface Assignment {
  id: string
  workoutId: string
  date: DayKey
}

export interface ScheduleRepo {
  listAssignments(): Promise<Assignment[]>
  putAssignment(a: Assignment): Promise<void>
  deleteAssignment(id: string): Promise<void>
}
