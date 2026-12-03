import * as infraRepo from '@/infra'
import { loadSnapshot } from '@/application/boot'
import { createDataUseCases } from '@/application/data'
import { createExercisesUseCases } from '@/application/exercises'
import { createLogUseCases } from '@/application/log'
import { createTimerUseCases } from '@/application/timer'
import { createWorkoutsUseCases } from '@/application/workouts'

export const useCases = {
  exercises: createExercisesUseCases(infraRepo),
  workouts: createWorkoutsUseCases(infraRepo),
  log: createLogUseCases(infraRepo),
  timer: createTimerUseCases({ timer: infraRepo, workouts: infraRepo, log: infraRepo }),
  data: createDataUseCases(infraRepo),
  snapshot: () => loadSnapshot(infraRepo),
}
