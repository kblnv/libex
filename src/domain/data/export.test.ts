import { strFromU8, unzipSync } from 'fflate'
import { describe, expect, it, vi } from 'vitest'

import type { Exercise } from '@/domain/exercises'
import type { Execution } from '@/domain/log'
import type { Assignment } from '@/domain/schedule'
import type { Workout } from '@/domain/workouts'
import { buildManifest, buildMarkdown, buildMdZip, buildZip } from './export'

const photoBytes = new Uint8Array([10, 20, 30, 40])
const exerciseWithBlob: Exercise = {
  id: 'ex-1',
  name: 'Pull-ups',
  description: 'wide grip',
  photoBlob: new Blob([photoBytes], { type: 'image/jpeg' }),
}
const exerciseWithLink: Exercise = {
  id: 'ex-2',
  name: 'Squats',
  description: 'feet shoulder-width apart',
  photoLink: 'https://img.example/squat.jpg',
}
const exerciseBare: Exercise = { id: 'ex-3', name: 'Plank', description: '' }
const exerciseWithVideo: Exercise = {
  id: 'ex-4',
  name: 'Push-ups',
  description: '',
  videoLink: 'https://video.example/push-ups.mp4',
}

const workout: Workout = {
  id: 'w-1',
  name: 'Upper body',
  slots: [
    { exerciseId: 'ex-1', sets: 3, reps: 10, restSeconds: 60 },
    { exerciseId: 'ex-2', sets: 2, reps: 12 },
    { exerciseId: 'ex-3', sets: 1, seconds: 45 },
    { exerciseId: 'ex-4', sets: 4, reps: 10 },
  ],
  weekdays: [0, 2],
}
const assignment: Assignment = { id: 'a-1', workoutId: 'w-1', date: '2026-12-03' }
const execution: Execution = {
  id: 'e-1',
  workoutId: 'w-1',
  workoutName: 'Upper body',
  date: '2026-12-03',
  durationSeconds: 300,
}

const snap = {
  exercises: [exerciseWithBlob, exerciseWithLink, exerciseBare, exerciseWithVideo],
  workouts: [workout],
  assignments: [assignment],
  executions: [execution],
}

describe('buildManifest', () => {
  it('puts data into the named exercises/workouts/assignments/executions sections', () => {
    const m = buildManifest(snap)
    expect(m.version).toBe(1)
    expect(m.exercises.map((e) => e.id)).toEqual(['ex-1', 'ex-2', 'ex-3', 'ex-4'])
    expect(m.workouts).toEqual([workout])
    expect(m.assignments).toEqual([assignment])
    expect(m.executions).toEqual([execution])
  })

  it('exportedAt is an ISO string of the current moment', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-03T10:20:30.000Z'))
    try {
      expect(buildManifest(snap).exportedAt).toBe('2026-12-03T10:20:30.000Z')
    } finally {
      vi.useRealTimers()
    }
  })

  it('for videoLink: the link is copied into the manifest', () => {
    const exercises = buildManifest(snap).exercises
    expect(exercises[3]!.videoLink).toBe('https://video.example/push-ups.mp4')
    expect(exercises[2]!.videoLink).toBeUndefined()
  })

  it('for photoBlob: photoFile = photos/<id>.jpg and no photoLink', () => {
    const [e] = buildManifest(snap).exercises
    expect(e.photoFile).toBe('photos/ex-1.jpg')
    expect(e.photoLink).toBeUndefined()
  })

  it('for photoLink: the link is copied and no photoFile', () => {
    const [, e] = buildManifest(snap).exercises
    expect(e.photoLink).toBe('https://img.example/squat.jpg')
    expect(e.photoFile).toBeUndefined()
  })

  it('an exercise with both a blob and a link gets photoFile and photoLink', () => {
    const [e] = buildManifest({ ...snap, exercises: [{ ...exerciseWithBlob, photoLink: 'https://img.example/alt.jpg' }] }).exercises
    expect(e.photoFile).toBe('photos/ex-1.jpg')
    expect(e.photoLink).toBe('https://img.example/alt.jpg')
  })
})

describe('buildZip', () => {
  it('unzipSync: manifest.json parses (version 1) and the photo keeps its bytes', async () => {
    const files = unzipSync(await buildZip(snap))
    const manifest = JSON.parse(strFromU8(files['manifest.json']!))
    expect(manifest.version).toBe(1)
    expect(files['photos/ex-1.jpg']).toEqual(photoBytes)
  })

  it('an exercise with neither a blob nor a link produces no photo file', async () => {
    const files = unzipSync(await buildZip(snap))
    expect(files['photos/ex-2.jpg']).toBeUndefined()
    expect(files['photos/ex-3.jpg']).toBeUndefined()
    expect(Object.keys(files).sort()).toEqual(['manifest.json', 'photos/ex-1.jpg'])
  })
})

const words = {
  title: 'My workouts',
  days: 'Days:',
  dayLabels: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  sets: (n: number) => `${n} sets`,
  reps: (n: number) => `${n} reps`,
  seconds: (n: number) => `${n} sec`,
  rest: (n: number) => `rest ${n} sec`,
}

describe('buildMarkdown', () => {
  it('renders each workout with numbered slots, schedule and rest', () => {
    const md = buildMarkdown(snap, words)
    expect(md).toContain('# My workouts')
    expect(md).toContain('## Upper body')
    expect(md).toContain('Days: Mo, We')
    expect(md).toContain('1. **Pull-ups** — 3 sets × 10 reps · rest 60 sec')
  })

  it('renders seconds slots and exercise description as a quote', () => {
    const md = buildMarkdown(
      {
        ...snap,
        workouts: [
          { ...workout, name: 'Hold', slots: [{ exerciseId: 'ex-3', sets: 3, seconds: 45 }, { exerciseId: 'ex-1', sets: 1, reps: 5 }] },
        ],
      },
      words,
    )
    expect(md).toContain('1. **Plank** — 3 sets × 45 sec')
    expect(md).toContain('> wide grip')
  })

  it('photoBlob becomes a relative photos/ link, photoLink a direct link, videoLink the name link', () => {
    const md = buildMarkdown(snap, words)
    expect(md).toContain('![Pull-ups](photos/ex-1.jpg)')
    expect(md).toContain('![Squats](https://img.example/squat.jpg)')
    expect(md).toContain('**[Push-ups](https://video.example/push-ups.mp4)**')
  })

  it('continuation lines are indented to the list item content column', () => {
    const md = buildMarkdown(snap, words)
    expect(md).toContain('1. **Pull-ups** — 3 sets × 10 reps · rest 60 sec\n   ![Pull-ups](photos/ex-1.jpg)\n   > wide grip')
  })

  it('contains no ids, assignments or executions; empty snapshot yields just the title', () => {
    const md = buildMarkdown({ exercises: [], workouts: [], assignments: [], executions: [] }, words)
    expect(md).toBe('# My workouts')
    expect(buildMarkdown(snap, words)).not.toContain('e-1')
  })

  it('reps win over seconds; markdown special chars pass through unescaped', () => {
    const md = buildMarkdown(
      {
        ...snap,
        exercises: [{ id: 'ex-5', name: 'We*rd [name]', description: '' }],
        workouts: [{ ...workout, name: 'X', slots: [{ exerciseId: 'ex-5', sets: 1, reps: 5, seconds: 30 }] }],
      },
      words,
    )
    expect(md).toContain('1. **We*rd [name]** — 1 sets × 5 reps')
  })

  it('skips slots whose exercise is missing from the library', () => {
    const md = buildMarkdown({ ...snap, exercises: [] }, words)
    expect(md).not.toContain('1.')
  })
})

describe('buildMdZip', () => {
  it('contains workouts.md and photo files, without manifest.json', async () => {
    const zip = unzipSync(await buildMdZip(snap, words))
    expect(Object.keys(zip).sort()).toEqual(['photos/ex-1.jpg', 'workouts.md'])
    expect(strFromU8(zip['workouts.md']!)).toContain('# My workouts')
    expect(new Uint8Array(zip['photos/ex-1.jpg']!)).toEqual(photoBytes)
  })
})
