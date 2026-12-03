import { describe, expect, it } from 'vitest'

import type { Execution, LogRepo } from '@/domain/log'
import { dayKeyOf } from '@/domain/schedule'
import { createLogUseCases } from './log'

function fakeRepo() {
  const executions: Execution[] = []
  const repo: LogRepo = {
    listExecutions: async () => [...executions],
    putExecution: async (e) => {
      executions.push(e)
    },
    deleteExecution: async (id) => {
      const index = executions.findIndex((e) => e.id === id)
      if (index !== -1) executions.splice(index, 1)
    },
  }
  return { repo, executions }
}

describe('createLogUseCases', () => {
  it('records an execution with the provided name and today date', async () => {
    const { repo, executions } = fakeRepo()

    const execution = await createLogUseCases(repo).recordExecution('w1', 'Upper body')

    expect(execution).toEqual({
      id: execution.id,
      workoutId: 'w1',
      workoutName: 'Upper body',
      date: dayKeyOf(new Date()),
    })
    expect(executions).toEqual([execution])
  })

  it('falls back to «Удалённая тренировка» when the workout name is missing', async () => {
    const { repo } = fakeRepo()

    const execution = await createLogUseCases(repo).recordExecution('ghost', undefined)

    expect(execution.workoutName).toBe('Удалённая тренировка')
  })

  it('keeps durationSeconds when provided', async () => {
    const { repo } = fakeRepo()

    const execution = await createLogUseCases(repo).recordExecution('w1', 'W', 120)

    expect(execution.durationSeconds).toBe(120)
  })

  it('omits durationSeconds when it is undefined', async () => {
    const { repo } = fakeRepo()

    const execution = await createLogUseCases(repo).recordExecution('w1', 'W')

    expect(execution).not.toHaveProperty('durationSeconds')
  })

  it('records on the provided date instead of today', async () => {
    const { repo, executions } = fakeRepo()

    const execution = await createLogUseCases(repo).recordExecution('w1', 'W', undefined, '2026-11-26')

    expect(execution.date).toBe('2026-11-26')
    expect(executions).toEqual([execution])
  })

  it('removes an execution by id', async () => {
    const { repo, executions } = fakeRepo()
    const useCases = createLogUseCases(repo)

    const execution = await useCases.recordExecution('w1', 'W')
    await useCases.recordExecution('w2', 'W2')

    await useCases.removeExecution(execution.id)

    expect(executions).toHaveLength(1)
    expect(executions[0]?.workoutId).toBe('w2')
  })
})
