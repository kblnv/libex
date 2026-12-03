import type { DataRepo, Snapshot } from '@/domain/data'
import { buildZip, parseSnapshot } from '@/domain/data'

export function createDataUseCases(repo: DataRepo) {
  return {
    async importData(bytes: Uint8Array): Promise<void> {
      const snapshot = await parseSnapshot(bytes)
      await repo.replaceAll(snapshot)
    },
    async exportSnapshot(lists: Snapshot): Promise<Uint8Array> {
      return buildZip(lists)
    },
    async resetAll(): Promise<void> {
      await repo.clearAll()
    },
  }
}
