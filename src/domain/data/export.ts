import { strToU8, zipSync } from 'fflate'

import type { DayKey } from '@/domain/schedule'
import { dayKeyOf } from '@/domain/schedule'
import type { Slot } from '@/domain/workouts'
import type { Snapshot } from './data.contract'

export interface ManifestV1 {
  version: 1
  exportedAt: string
  exercises: Array<{ id: string; name: string; description: string; photoLink?: string; photoFile?: string; videoLink?: string }>
  workouts: Array<{ id: string; name: string; weekdays: number[]; slots: Slot[] }>
  assignments: Array<{ id: string; workoutId: string; date: DayKey }>
  executions: Array<{ id: string; workoutId: string; workoutName: string; date: DayKey; durationSeconds?: number }>
}

export function buildManifest(snap: Snapshot): ManifestV1 {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    exercises: snap.exercises.map((e) => ({
      id: e.id,
      name: e.name,
      description: e.description,
      photoLink: e.photoLink,
      photoFile: e.photoBlob ? `photos/${e.id}.jpg` : undefined,
      videoLink: e.videoLink,
    })),
    workouts: snap.workouts.map((w) => ({ id: w.id, name: w.name, weekdays: w.weekdays, slots: w.slots })),
    assignments: snap.assignments.map((a) => ({ id: a.id, workoutId: a.workoutId, date: a.date })),
    executions: snap.executions.map((x) => ({
      id: x.id,
      workoutId: x.workoutId,
      workoutName: x.workoutName,
      date: x.date,
      durationSeconds: x.durationSeconds,
    })),
  }
}

export async function buildZip(snap: Snapshot): Promise<Uint8Array<ArrayBuffer>> {
  const files: Record<string, Uint8Array> = {
    'manifest.json': strToU8(JSON.stringify(buildManifest(snap), null, 2)),
  }
  for (const e of snap.exercises) {
    if (e.photoBlob) files[`photos/${e.id}.jpg`] = new Uint8Array(await e.photoBlob.arrayBuffer())
  }
  return zipSync(files)
}

export async function downloadExport(snap: Snapshot): Promise<void> {
  const zip = await buildZip(snap)
  const url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `workouts-export-${dayKeyOf(new Date())}.zip`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
