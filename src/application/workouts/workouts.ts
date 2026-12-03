import { newId } from '@/domain/id'
import type { Assignment, DayKey, ScheduleRepo } from '@/domain/schedule'
import type { Workout, WorkoutsRepo } from '@/domain/workouts'

export function createWorkoutsUseCases(repo: WorkoutsRepo & ScheduleRepo) {
  return {
    async saveWorkout(w: Workout): Promise<void> {
      await repo.putWorkout(w)
    },
    async removeWorkout(id: string): Promise<void> {
      await repo.deleteWorkout(id)
    },
    async assignWorkout(workoutId: string, date: DayKey): Promise<Assignment> {
      const assignment: Assignment = { id: newId(), workoutId, date }
      await repo.putAssignment(assignment)
      return assignment
    },
    async removeAssignment(id: string): Promise<void> {
      await repo.deleteAssignment(id)
    },
    async moveAssignment(assignment: Assignment, date: DayKey): Promise<void> {
      await repo.putAssignment({ ...assignment, date })
    },
  }
}
