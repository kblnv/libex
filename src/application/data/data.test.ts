import { describe, expect, it } from 'vitest'

import type { Snapshot } from '@/domain/data'
import { buildZip, ImportError, parseSnapshot } from '@/domain/data'
import { createDataUseCases } from './data'

const snap: Snapshot = {
  exercises: [
    { id: 'e1', name: 'Pull-ups', description: 'wide grip' },
    { id: 'e2', name: 'Squats', description: '', photoLink: 'https://img.example/squat.jpg' },
  ],
  workouts: [{ id: 'w1', name: 'Upper body', slots: [{ exerciseId: 'e1', sets: 3, reps: 10 }], weekdays: [0, 2] }],
  assignments: [{ id: 'a1', workoutId: 'w1', date: '2026-12-03' }],
  executions: [{ id: 'x1', workoutId: 'w1', workoutName: 'Upper body', date: '2026-12-03', durationSeconds: 300 }],
}

function fakeRepo() {
  const snapshots: Snapshot[] = []
  const state = { cleared: false }
  return {
    snapshots,
    state,
    repo: {
      replaceAll: async (s: Snapshot) => void snapshots.push(s),
      clearAll: async () => void (state.cleared = true),
    },
  }
}

describe('createDataUseCases', () => {
  it('importData replaces all data with the parsed snapshot', async () => {
    const { repo, snapshots } = fakeRepo()

    await createDataUseCases(repo).importData(await buildZip(snap))

    expect(snapshots).toHaveLength(1)
    expect(snapshots[0]).toEqual(snap)
  })

  it('importData propagates parse errors without touching the repo', async () => {
    const { repo, snapshots } = fakeRepo()

    await expect(createDataUseCases(repo).importData(new Uint8Array([1, 2, 3]))).rejects.toBeInstanceOf(ImportError)
    expect(snapshots).toEqual([])
  })

  it('exportSnapshot produces bytes that parse back into the same snapshot', async () => {
    const { repo } = fakeRepo()

    const bytes = await createDataUseCases(repo).exportSnapshot(snap)

    await expect(parseSnapshot(bytes)).resolves.toEqual(snap)
  })

  it('resetAll clears the repo', async () => {
    const { repo, state } = fakeRepo()

    await createDataUseCases(repo).resetAll()

    expect(state.cleared).toBe(true)
  })
})
