import type { Workout } from '@/domain/workouts'

export interface Exercise {
  id: string
  name: string
  description: string
  photoLink?: string
  photoBlob?: Blob
  videoLink?: string
}

export interface ExercisesRepo {
  listExercises(): Promise<Exercise[]>
  putExercise(e: Exercise): Promise<void>
  deleteExerciseCascade(id: string): Promise<Workout[]>
}
