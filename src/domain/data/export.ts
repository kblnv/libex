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

export interface MdWords {
  title: string
  days: string
  dayLabels: readonly string[]
  sets: (n: number) => string
  reps: (n: number) => string
  seconds: (n: number) => string
  rest: (n: number) => string
}

export function buildMarkdown(snap: Snapshot, words: MdWords): string {
  const byId = new Map(snap.exercises.map((e) => [e.id, e]))
  const lines: string[] = [`# ${words.title}`, '']
  for (const w of snap.workouts) {
    lines.push(`## ${w.name}`)
    if (w.weekdays.length) {
      lines.push(`${words.days} ${w.weekdays.map((d) => words.dayLabels[d]).join(', ')}`)
    }
    lines.push('')
    let n = 0
    for (const slot of w.slots) {
      const exercise = byId.get(slot.exerciseId)
      if (!exercise) continue
      n += 1
      const name = exercise.videoLink ? `**[${exercise.name}](${exercise.videoLink})**` : `**${exercise.name}**`
      const amount = slot.reps !== undefined ? words.reps(slot.reps) : slot.seconds !== undefined ? words.seconds(slot.seconds) : ''
      let line = `${n}. ${name} — ${words.sets(slot.sets)}`
      if (amount) line += ` × ${amount}`
      if (slot.restSeconds !== undefined) line += ` · ${words.rest(slot.restSeconds)}`
      lines.push(line)
      const pad = ' '.repeat(String(n).length + 2)
      if (exercise.photoBlob) lines.push(`${pad}![${exercise.name}](photos/${exercise.id}.jpg)`)
      else if (exercise.photoLink) lines.push(`${pad}![${exercise.name}](${exercise.photoLink})`)
      if (exercise.description) lines.push(`${pad}> ${exercise.description}`)
    }
    lines.push('')
  }
  return lines.join('\n').replace(/\n+$/, '')
}

function downloadBytes(bytes: Uint8Array<ArrayBuffer>, filename: string): void {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export async function downloadExport(snap: Snapshot): Promise<void> {
  downloadBytes(await buildZip(snap), `workouts-export-${dayKeyOf(new Date())}.zip`)
}

export async function buildMdZip(snap: Snapshot, words: MdWords): Promise<Uint8Array<ArrayBuffer>> {
  const files: Record<string, Uint8Array> = {
    'workouts.md': strToU8(buildMarkdown(snap, words)),
  }
  for (const e of snap.exercises) {
    if (e.photoBlob) files[`photos/${e.id}.jpg`] = new Uint8Array(await e.photoBlob.arrayBuffer())
  }
  return zipSync(files)
}

export async function downloadMdExport(snap: Snapshot, words: MdWords): Promise<void> {
  downloadBytes(await buildMdZip(snap, words), `workouts-export-${dayKeyOf(new Date())}.zip`)
}
