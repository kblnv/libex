import { strFromU8, unzipSync } from 'fflate'
import { z } from 'zod'

import { normalizeLink } from '@/domain/exercises'
import type { Snapshot } from './data.contract'
import type { ManifestV1 } from './export'

export class ImportError extends Error {}

const slotSchema = z.object({
  exerciseId: z.string(),
  sets: z.number().int('ожидается целое число').min(1, 'подходов должно быть не меньше 1'),
  reps: z.number().int('ожидается целое число').min(1, 'повторений должно быть не меньше 1').optional(),
  seconds: z.number().int('ожидается целое число').min(1, 'секунд должно быть не меньше 1').optional(),
  restSeconds: z.number().int('ожидается целое число').min(0, 'отдых не может быть отрицательным').optional(),
})

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'ожидается дата в формате ГГГГ-ММ-ДД')

const manifestSchema = z.object({
  version: z.literal(1, 'поддерживается только версия 1'),
  exportedAt: z.string(),
  exercises: z.array(
    z.object({
      id: z.string(),
      name: z.string().min(1, 'название не может быть пустым'),
      description: z.string(),
      photoLink: z.string().optional(),
      photoFile: z.string().optional(),
      videoLink: z.string().optional(),
    }),
  ),
  workouts: z.array(
    z.object({
      id: z.string(),
      name: z.string().min(1, 'название не может быть пустым'),
      weekdays: z.array(z.number().int('ожидается целое число').min(0).max(6, 'день недели — число от 0 (Пн) до 6 (Вс)')),
      slots: z.array(slotSchema),
    }),
  ),
  assignments: z.array(z.object({ id: z.string(), workoutId: z.string(), date: dateSchema })),
  executions: z.array(
    z.object({
      id: z.string(),
      workoutId: z.string(),
      workoutName: z.string(),
      date: dateSchema,
      durationSeconds: z.number().min(0, 'длительность не может быть отрицательной').optional(),
    }),
  ),
})

const typeNames: Record<string, string> = {
  string: 'строка',
  number: 'число',
  array: 'массив',
  object: 'объект',
}

function formatPath(path: PropertyKey[]): string {
  return path.reduce<string>(
    (acc, key) => (typeof key === 'number' ? `${acc}[${key}]` : acc ? `${acc}.${String(key)}` : String(key)),
    '',
  )
}

function describeIssue(issue: z.core.$ZodIssue): string {
  if (issue.code === 'invalid_type') {
    return issue.input === undefined ? 'обязательное поле' : `ожидается ${typeNames[issue.expected] ?? issue.expected}`
  }
  return issue.message
}

async function parseZip(bytes: Uint8Array): Promise<{ manifest: ManifestV1; photos: Map<string, Blob> }> {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(bytes)
  } catch {
    throw new ImportError('не удалось прочитать файл: это не ZIP-архив')
  }

  const manifestBytes = files['manifest.json']
  if (!manifestBytes) throw new ImportError('manifest.json отсутствует в архиве')

  let raw: unknown
  try {
    raw = JSON.parse(strFromU8(manifestBytes))
  } catch {
    throw new ImportError('manifest.json: некорректный JSON')
  }

  const parsed = manifestSchema.safeParse(raw)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!
    const where = formatPath(issue.path)
    throw new ImportError(`manifest.json${where ? `: ${where}` : ''}: ${describeIssue(issue)}`)
  }
  const manifest: ManifestV1 = parsed.data

  const checkUnique = (ids: string[], section: string) => {
    const seen = new Set<string>()
    for (const [i, id] of ids.entries()) {
      if (seen.has(id)) throw new ImportError(`manifest.json: ${section}[${i}]: дубликат id "${id}"`)
      seen.add(id)
    }
  }
  checkUnique(manifest.exercises.map((e) => e.id), 'exercises')
  checkUnique(manifest.workouts.map((w) => w.id), 'workouts')
  checkUnique(manifest.assignments.map((a) => a.id), 'assignments')
  checkUnique(manifest.executions.map((e) => e.id), 'executions')

  const exerciseIds = new Set(manifest.exercises.map((e) => e.id))
  for (const [i, workout] of manifest.workouts.entries()) {
    for (const [j, slot] of workout.slots.entries()) {
      if (!exerciseIds.has(slot.exerciseId)) {
        throw new ImportError(
          `manifest.json: workouts[${i}].slots[${j}]: exerciseId "${slot.exerciseId}" отсутствует в exercises`,
        )
      }
    }
  }

  const photos = new Map<string, Blob>()
  for (const [name, data] of Object.entries(files)) {
    if (name.startsWith('photos/') && !name.endsWith('/')) photos.set(name, new Blob([new Uint8Array(data)]))
  }

  manifest.exercises.forEach((e, i) => {
    if (e.photoFile && !photos.has(e.photoFile)) {
      throw new ImportError(`manifest.json: exercises[${i}]: photoFile "${e.photoFile}" отсутствует в архиве`)
    }
  })

  return { manifest, photos }
}

export async function parseSnapshot(bytes: Uint8Array): Promise<Snapshot> {
  const { manifest, photos } = await parseZip(bytes)
  return {

    exercises: manifest.exercises.map((e) => ({
      id: e.id,
      name: e.name,
      description: e.description,
      photoLink: e.photoLink !== undefined ? normalizeLink(e.photoLink) : undefined,
      photoBlob: e.photoFile ? photos.get(e.photoFile) : undefined,
      videoLink: e.videoLink !== undefined ? normalizeLink(e.videoLink) : undefined,
    })),
    workouts: manifest.workouts,
    assignments: manifest.assignments,
    executions: manifest.executions,
  }
}
