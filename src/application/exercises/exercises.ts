import type { Exercise, ExercisesRepo } from '@/domain/exercises'
import type { Workout } from '@/domain/workouts'

export function createExercisesUseCases(repo: ExercisesRepo) {
  return {
    async saveExercise(e: Exercise): Promise<void> {
      await repo.putExercise(e)
    },
    async removeExercise(id: string): Promise<{ workouts: Workout[] }> {
      const workouts = await repo.deleteExerciseCascade(id)
      return { workouts }
    },
  }
}
