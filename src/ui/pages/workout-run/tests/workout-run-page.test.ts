import 'fake-indexeddb/auto'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/ui/App.vue'
import { db } from '@/infra'
import {
  exercisesStore,
  executionsStore,
  saveExercise,
  saveTimerRun,
  saveWorkout,
  timerStore,
  workoutsStore,
} from '@/ui/store'
import { loadAll } from '@/ui/store/boot'
import type { Exercise } from '@/domain/exercises'
import type { Workout } from '@/domain/workouts'
import WorkoutRunPage from '@/ui/pages/workout-run/index.vue'
import { routes } from '@/ui/router'

enableAutoUnmount(afterEach)

const exercise = (id: string, name: string): Exercise => ({ id, name, description: '' })

const workout = (id: string, name: string, slots: Workout['slots']): Workout => ({
  id,
  name,
  slots,
  weekdays: [],
})

async function mountAt(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] } })
  return { wrapper, router }
}

function fakeClock(at: string) {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  vi.setSystemTime(new Date(at))
}

function restSecondsOf(wrapper: VueWrapper): number {
  const [m, s] = wrapper.find('.run-rest-count').text().split(':').map(Number)
  return m! * 60 + s!
}

beforeEach(async () => {
  await db.delete()
  await db.open()
  exercisesStore.set([])
  workoutsStore.set([])
  executionsStore.set([])
  timerStore.set(null)
  sessionStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('WorkoutRunPage', () => {
  it('routes /workouts/:id/run to the run screen', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })

    const load = router.resolve('/workouts/w1/run').matched[0]?.components?.default as () => Promise<{ default: unknown }>
    expect((await load()).default).toBe(WorkoutRunPage)
  })

  it('shows slots with params, rest and exercise name', async () => {
    exercisesStore.set([exercise('e1', 'Squats'), exercise('e2', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 3, reps: 12 },
        { exerciseId: 'e2', sets: 3, seconds: 60, restSeconds: 60 },
        { exerciseId: 'gone', sets: 2, reps: 8 },
      ]),
    ])

    const { wrapper } = await mountAt('/workouts/w1/run')

    expect(wrapper.find('h1').text()).toBe('Strength')
    expect(wrapper.findAll('.run-slot-name').map((node) => node.text())).toEqual([
      'Squats',
      'Plank',
      'Упражнение удалено',
    ])
    expect(wrapper.findAll('.run-slot-params').map((node) => node.text())).toEqual([
      '3 × 12',
      '3 × 60 сек',
      '2 × 8',
    ])
    expect(wrapper.findAll('.run-slot-rest').map((node) => node.text())).toEqual([
      'отдых 60 сек',
    ])
  })

  it('shows exercise photo thumbnails only for exercises that have a photo', async () => {
    exercisesStore.set([
      { id: 'e1', name: 'Squats', description: '', photoLink: 'https://example.com/squats.jpg' },
      exercise('e2', 'Plank'),
    ])
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 3, reps: 12 },
        { exerciseId: 'e2', sets: 3, seconds: 60 },
      ]),
    ])

    const { wrapper } = await mountAt('/workouts/w1/run')

    const photos = wrapper.findAll('.run-slot-photo')
    expect(photos).toHaveLength(1)
    expect(photos[0].attributes('src')).toBe('https://example.com/squats.jpg')
  })

  it('links existing exercise names to their pages but not the removed placeholder', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 3, reps: 12 },
        { exerciseId: 'gone', sets: 2, reps: 8 },
      ]),
    ])

    const { wrapper } = await mountAt('/workouts/w1/run')

    const names = wrapper.findAll('.run-slot-name')
    expect(names[0]!.attributes('href')).toBe('/exercises/e1')
    expect(names[1]!.attributes('href')).toBeUndefined()
  })

  it('shows the exercise description as a technique hint inside the slot', async () => {
    exercisesStore.set([
      { id: 'e1', name: 'Squats', description: 'Спина прямая' },
      exercise('e2', 'Plank'),
    ])
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 3, reps: 12 },
        { exerciseId: 'e2', sets: 3, seconds: 60 },
      ]),
    ])

    const { wrapper } = await mountAt('/workouts/w1/run')

    const notes = wrapper.findAll('.run-slot-note')
    expect(notes).toHaveLength(1)
    expect(notes[0].text()).toBe('Спина прямая')
  })

  it('shows a video link only for exercises that have one and does not mark the slot on its tap', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([
      { id: 'e1', name: 'Squats', description: '', videoLink: 'https://example.com/squats.mp4' },
      exercise('e2', 'Plank'),
    ])
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 3, reps: 12 },
        { exerciseId: 'e2', sets: 1, reps: 8 },
      ]),
    ])

    const { wrapper } = await mountAt('/workouts/w1/run')

    const videos = wrapper.findAll('.run-slot-video')
    expect(videos).toHaveLength(1)
    expect(videos[0].attributes('href')).toBe('https://example.com/squats.mp4')
    expect(videos[0].attributes('target')).toBe('_blank')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await videos[0].trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(wrapper.findAll('.run-slot')[0].classes()).not.toContain('run-slot-done')
    expect(wrapper.find('.run-slot-sets').exists()).toBe(false)
  })

  it('does not mark the slot done when tapping the exercise name while running', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])

    const { wrapper } = await mountAt('/workouts/w1/run')
    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()?.workoutId).toBe('w1'))

    const link = wrapper.find('.run-slot-name').element
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    event.preventDefault()
    link.dispatchEvent(event)
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(wrapper.findAll('.run-slot')[0].classes()).not.toContain('run-slot-done')
    expect(wrapper.vm.$route.path).toBe('/workouts/w1/run')
  })

  it('shows the placeholder for a missing workout', async () => {
    const { wrapper } = await mountAt('/workouts/nope/run')

    expect(wrapper.text()).toContain('Тренировка не найдена')
  })

  it('shows the last execution date and duration before the start', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    executionsStore.set([
      { id: 'x1', workoutId: 'w1', workoutName: 'Strength', date: '2026-11-20', durationSeconds: 1500 },
      { id: 'x2', workoutId: 'w1', workoutName: 'Strength', date: '2026-12-01', durationSeconds: 2700 },
      { id: 'x3', workoutId: 'w2', workoutName: 'Other', date: '2026-12-02', durationSeconds: 600 },
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    expect(wrapper.find('.run-last').text()).toBe('прошлый раз 1 дек. · ✓ 45 мин')
  })

  it('hides the last-execution line without executions', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper } = await mountAt('/workouts/w1/run')

    expect(wrapper.find('.run-last').exists()).toBe(false)
  })

  it('has no manual "mark as done" — completion happens only via Finish', async () => {
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper } = await mountAt('/workouts/w1/run')

    expect(wrapper.find('.run-complete').exists()).toBe(false)
  })

  it('"Start workout" starts the timer and shows 00:05 after five ticks', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    expect(timerStore.get()).toMatchObject({ workoutId: 'w1' })
    expect(wrapper.find('.run-timer').text()).toBe('00:00')

    vi.advanceTimersByTime(5000)
    await flushPromises()

    expect(wrapper.find('.run-timer').text()).toBe('00:05')
  })

  it('shows the planned duration before start and the remaining estimate under the running timer', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([
      workout('w1', 'Core', [
        { exerciseId: 'e1', sets: 2, seconds: 60, restSeconds: 30 },
        { exerciseId: 'e2', sets: 3, reps: 10, restSeconds: 60 },
      ]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    expect(wrapper.find('.run-planned').text()).toBe('план ~6 минут')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    expect(wrapper.find('.run-planned').text()).toBe('осталось ~6 минут')

    await wrapper.findAll('.run-slot')[0]!.trigger('click')
    await wrapper.findAll('.run-slot')[0]!.trigger('click')
    await vi.waitFor(() =>
      expect(wrapper.find('.run-planned').text()).toBe('осталось ~3 минуты'),
    )
  })

  it('hides the planned duration when slots carry no time', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    expect(wrapper.find('.run-planned').exists()).toBe(false)
  })

  it('"Finish" records an execution with duration and stops the timer', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    vi.advanceTimersByTime(5000)

    await wrapper.find('.run-finish').trigger('click')
    await vi.waitFor(() => expect(executionsStore.get()).toHaveLength(1))

    expect(executionsStore.get()).toEqual([
      {
        id: expect.any(String),
        workoutId: 'w1',
        workoutName: 'Strength',
        date: '2026-12-03',
        durationSeconds: 5,
      },
    ])
    expect(timerStore.get()).toBeNull()
    expect(wrapper.find('.run-timer').exists()).toBe(false)
    expect(wrapper.find('.run-finished').text()).toBe('Тренировка записана')
    expect(wrapper.find('.run-start').exists()).toBe(false)
  })

  it('canceling the run stops the timer without recording an execution', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper, router } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    vi.advanceTimersByTime(5000)

    await wrapper.find('.run-cancel').trigger('click')
    expect(wrapper.find('.dialog-content').attributes('data-state')).toBe('open')

    await wrapper.find('.dialog-content .button-danger').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).toBeNull())
    expect(executionsStore.get()).toEqual([])
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/workouts'))
  })

  it('asks before overwriting a run of a different workout', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      workout('w1', 'Morning', [{ exerciseId: 'e1', sets: 2, reps: 10 }]),
      workout('w2', 'Evening', [{ exerciseId: 'e1', sets: 2, reps: 10 }]),
    ])
    timerStore.set({ workoutId: 'w1', startedAt: Date.now() - 10_000 })
    const { wrapper } = await mountAt('/workouts/w2/run')

    await wrapper.find('.run-start').trigger('click')
    expect(wrapper.find('.dialog-content').attributes('data-state')).toBe('open')
    expect(wrapper.find('.dialog-content').text()).toContain('Morning')
    await flushPromises()
    expect(timerStore.get()?.workoutId).toBe('w1')

    await wrapper.find('.dialog-content .button-danger').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()?.workoutId).toBe('w2'))
  })

  it('skips a slot without sets and moves on to the next one', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Squats'), exercise('e2', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 3, reps: 12 },
        { exerciseId: 'e2', sets: 2, reps: 10 },
      ]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    await wrapper.find('.run-slot-skip').trigger('click')
    await vi.waitFor(() =>
      expect(timerStore.get()?.marks).toEqual({
        done: [],
        sets: {},
        skipped: [0],
      }),
    )

    expect(wrapper.findAll('.run-slot-skip')).toHaveLength(1)
    expect(wrapper.find('.run-slot-skipped').exists()).toBe(true)

    await wrapper.find('.run-slot-skip').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('.run-all-done').exists()).toBe(true))
  })

  it('skipped marks survive a restart of the app', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Squats'), exercise('e2', 'Plank')])
    await saveWorkout(
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 3, reps: 12 },
        { exerciseId: 'e2', sets: 2, reps: 10 },
      ]),
    )
    const { wrapper } = await mountAt('/workouts/w1/run')
    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await wrapper.find('.run-slot-skip').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()?.marks?.skipped).toEqual([0]))
    wrapper.unmount()

    timerStore.set(null)
    await loadAll()
    const second = await mountAt('/workouts/w1/run')
    await vi.waitFor(() => expect(second.wrapper.find('.run-slot-done').exists()).toBe(true))
    expect(second.wrapper.find('.run-slot-skipped').exists()).toBe(true)
    expect(second.wrapper.findAll('.run-slot-skip')).toHaveLength(1)
    second.wrapper.unmount()
  })

  it('closing the overwrite dialog keeps the other run going', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      workout('w1', 'Morning', [{ exerciseId: 'e1', sets: 2, reps: 10 }]),
      workout('w2', 'Evening', [{ exerciseId: 'e1', sets: 2, reps: 10 }]),
    ])
    timerStore.set({ workoutId: 'w1', startedAt: Date.now() - 10_000 })
    const { wrapper } = await mountAt('/workouts/w2/run')

    await wrapper.find('.run-start').trigger('click')
    await wrapper.find('.dialog-content .button-secondary').trigger('click')
    await flushPromises()
    expect(timerStore.get()?.workoutId).toBe('w1')
  })

  it('closing the cancel dialog keeps the run going', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    await wrapper.find('.run-cancel').trigger('click')
    await wrapper.find('.dialog-content .button-secondary').trigger('click')

    await vi.waitFor(() => expect(wrapper.find('.dialog-content').exists()).toBe(false))
    expect(timerStore.get()).not.toBeNull()
    expect(wrapper.find('.run-timer').exists()).toBe(true)
  })

  it('offers to run the workout again right after finishing', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await wrapper.find('.run-finish').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).toBeNull())

    const again = wrapper.find('.run-again')
    expect(again.exists()).toBe(true)
    expect(again.text()).toBe('Ещё раз')

    await again.trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    expect(wrapper.find('.run-timer').exists()).toBe(true)
    expect(wrapper.find('.run-finished').exists()).toBe(false)
  })

  it('shows a saved summary with duration after finishing', async () => {    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    vi.advanceTimersByTime(7_200_000)

    await wrapper.find('.run-finish').trigger('click')
    await vi.waitFor(() =>
      expect(wrapper.find('.run-finished').text()).toBe('Тренировка записана · 120 минут'),
    )
    expect(wrapper.find('.run-start').exists()).toBe(false)
  })

  it('pauses and resumes the stopwatch', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    vi.advanceTimersByTime(60_000)
    await vi.waitFor(() => expect(wrapper.find('.run-timer').text()).toBe('01:00'))

    await wrapper.find('.run-pause').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()?.pausedAt).toBeDefined())
    vi.advanceTimersByTime(30_000)
    expect(wrapper.find('.run-timer').text()).toBe('01:00')

    await wrapper.find('.run-pause').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()?.pausedAt).toBeUndefined())
    vi.advanceTimersByTime(30_000)
    await vi.waitFor(() => expect(wrapper.find('.run-timer').text()).toBe('01:30'))
  })

  it('records a workout across midnight on the completion day', async () => {
    fakeClock('2026-12-03T23:59:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    vi.advanceTimersByTime(120000)

    await wrapper.find('.run-finish').trigger('click')
    await vi.waitFor(() => expect(executionsStore.get()).toHaveLength(1))

    expect(executionsStore.get()[0]).toMatchObject({
      date: '2026-12-04',
      durationSeconds: 120,
    })
  })

  it('shows an already running timer for this workout on open', async () => {
    fakeClock('2026-12-03T10:00:00')
    const t0 = Date.parse('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    timerStore.set({ workoutId: 'w1', startedAt: t0 - 5000 })

    const { wrapper } = await mountAt('/workouts/w1/run')

    expect(wrapper.find('.run-timer').text()).toBe('00:05')
    expect(wrapper.find('.run-start').exists()).toBe(false)
  })

  it('does not show a timer for another workout', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    timerStore.set({ workoutId: 'w2', startedAt: Date.now() })

    const { wrapper } = await mountAt('/workouts/w1/run')

    expect(wrapper.find('.run-timer').exists()).toBe(false)
    expect(wrapper.find('.run-start').exists()).toBe(true)
  })

  it('slot rest starts a countdown when the timer is running and cancels on click', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    await wrapper.find('.run-rest-start').trigger('click')
    expect(wrapper.find('.run-rest').exists()).toBe(true)

    const barWidth = (w: VueWrapper) =>
      Number(/([\d.]+)%/.exec(w.find('.run-rest-bar').attributes('style')!)?.[1])
    const before = wrapper.find('.run-rest-count').text()

    expect(barWidth(wrapper)).toBeGreaterThan(90)
    await vi.advanceTimersByTimeAsync(3000)
    expect(wrapper.find('.run-rest-count').text()).not.toBe(before)
    expect(barWidth(wrapper)).toBeLessThan(100)

    await vi.advanceTimersByTimeAsync(60000)
    expect(wrapper.find('.run-rest-count').text()).toBe('00:00')

    await wrapper.find('.run-rest').trigger('click')
    expect(wrapper.find('.run-rest').exists()).toBe(false)
  })

  it('marks the rest countdown as urgent in the final five seconds', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    await wrapper.find('.run-rest-start').trigger('click')
    expect(wrapper.find('.run-rest-count').classes()).not.toContain('run-rest-urgent')

    await vi.advanceTimersByTimeAsync((restSecondsOf(wrapper) - 4) * 1000)
    await flushPromises()
    expect(restSecondsOf(wrapper)).toBe(4)
    expect(wrapper.find('.run-rest-count').classes()).toContain('run-rest-urgent')
  })

  it('shows the rest countdown in the tab title and restores it after the rest ends', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    await wrapper.find('.run-rest-start').trigger('click')
    const count = () => wrapper.find('.run-rest-count').text()
    await vi.waitFor(() => expect(document.title).toContain('Отдых'))
    expect(document.title).toBe(`${count()} · Отдых`)

    await vi.advanceTimersByTimeAsync(3000)
    expect(document.title).toBe(`${count()} · Отдых`)

    await wrapper.find('.run-rest').trigger('click')

    expect(document.title).toBe(`${wrapper.find('.run-timer').text()} · Strength`)
  })

  it('shows the running stopwatch in the tab title', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    expect(document.title).toBe(`${wrapper.find('.run-timer').text()} · Strength`)

    vi.advanceTimersByTime(5000)
    await flushPromises()
    expect(document.title).toBe('00:05 · Strength')

    await wrapper.find('.run-finish').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).toBeNull())
    expect(document.title).not.toContain('Strength')
  })

  it('shortening the running rest cuts 30 seconds and finishing it on minus', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await wrapper.find('.run-rest-start').trigger('click')

    const seconds = () => {
      const label = wrapper.find('.run-rest-count').text()
      return parseInt(label.slice(0, 2)) * 60 + parseInt(label.slice(3))
    }
    const before = seconds()

    await wrapper.find('.run-rest-shorten').trigger('click')
    expect(seconds()).toBe(before - 30)

    await vi.advanceTimersByTimeAsync(30_000)
    await wrapper.find('.run-rest-shorten').trigger('click')
    expect(wrapper.find('.run-rest').exists()).toBe(false)
    await vi.waitFor(() => expect(timerStore.get()?.rest).toEqual({ endsAt: null, paused: null }))
  })

  it('pausing the stopwatch freezes the rest countdown until resume', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await wrapper.find('.run-rest-start').trigger('click')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(wrapper.find('.run-rest-count').text()).toBe('00:51')

    await wrapper.find('.run-pause').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()?.pausedAt).toBeDefined())
    vi.advanceTimersByTime(20_000)
    await vi.waitFor(() => expect(wrapper.find('.run-rest-count').text()).toBe('00:51'))

    await wrapper.find('.run-pause').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()?.pausedAt).toBeUndefined())
    await vi.advanceTimersByTimeAsync(10_000)
    await vi.waitFor(() => expect(wrapper.find('.run-rest-count').text()).toBe('00:41'))
  })

  it('rest is hidden while the timer is not running and clears on finish', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    expect(wrapper.find('.run-rest-start').exists()).toBe(false)

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await wrapper.find('.run-rest-start').trigger('click')
    expect(wrapper.find('.run-rest').exists()).toBe(true)

    await wrapper.find('.run-finish').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).toBeNull())
    expect(wrapper.find('.run-rest').exists()).toBe(false)
  })

  it('marks a slot done only after all sets are tapped and unmarks with a reset on the next click', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 3, reps: 12 },
        { exerciseId: 'e1', sets: 1, reps: 8 },
      ]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    const slots = wrapper.findAll('.run-slot')
    expect(slots[0].classes()).not.toContain('run-slot-done')

    await slots[0].trigger('click')
    expect(wrapper.findAll('.run-slot')[0].classes()).not.toContain('run-slot-done')
    expect(wrapper.find('.run-slot-sets').text()).toBe('1 из 3')

    await slots[0].trigger('click')
    await slots[0].trigger('click')
    expect(wrapper.findAll('.run-slot')[0].classes()).toContain('run-slot-done')
    expect(wrapper.findAll('.run-slot')[1].classes()).not.toContain('run-slot-done')

    await slots[0].trigger('click')
    expect(wrapper.findAll('.run-slot')[0].classes()).not.toContain('run-slot-done')
    expect(wrapper.find('.run-slot-sets').exists()).toBe(false)
  })

  it('shows the all-done hint only after every slot is closed', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 1, reps: 12 },
        { exerciseId: 'e1', sets: 1, reps: 8 },
      ]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    expect(wrapper.find('.run-all-done').exists()).toBe(false)

    await wrapper.findAll('.run-slot')[0].trigger('click')
    expect(wrapper.find('.run-all-done').exists()).toBe(false)

    await wrapper.findAll('.run-slot')[1].trigger('click')
    expect(wrapper.find('.run-all-done').text()).toBe(
      'Все упражнения выполнены — можно завершать',
    )
  })

  it('scrolls the next undone slot into view when a slot closes', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 2, reps: 12 },
        { exerciseId: 'e1', sets: 2, reps: 8 },
      ]),
    ])
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView

    const { wrapper } = await mountAt('/workouts/w1/run')
    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    await wrapper.findAll('.run-slot')[0].trigger('click')
    expect(scrollIntoView).not.toHaveBeenCalled()

    await wrapper.findAll('.run-slot')[0].trigger('click')
    await vi.waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
    delete (Element.prototype as Partial<Element>).scrollIntoView
  })

  it('skips a closed slot in the scroll target too — the view moves past the skipped one', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 1, reps: 12 },
        { exerciseId: 'e1', sets: 1, reps: 8 },
        { exerciseId: 'e1', sets: 1, reps: 6 },
      ]),
    ])
    const scrolled: Element[] = []
    Element.prototype.scrollIntoView = function () {
      scrolled.push(this as Element)
    }

    const { wrapper } = await mountAt('/workouts/w1/run')
    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    await wrapper.findAll('.run-slot-skip')[0].trigger('click')
    await vi.waitFor(() => expect(scrolled.length).toBe(1))
    expect(scrolled[0]).toBe(wrapper.findAll('.run-slot')[1].element)

    await wrapper.findAll('.run-slot-skip')[0].trigger('click')
    await vi.waitFor(() => expect(scrolled.length).toBe(2))
    expect(scrolled[1]).toBe(wrapper.findAll('.run-slot')[2].element)

    delete (Element.prototype as Partial<Element>).scrollIntoView
  })

  it('counts the marked slots in the progress line while running', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 3, reps: 12 },
        { exerciseId: 'e1', sets: 2, reps: 8 },
        { exerciseId: 'e1', sets: 2, reps: 8 },
      ]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    expect(wrapper.find('.run-progress').text()).toBe('0 из 3')

    await wrapper.findAll('.run-slot')[1].trigger('click')
    await wrapper.findAll('.run-slot')[1].trigger('click')
    expect(wrapper.find('.run-progress').text()).toBe('1 из 3')
  })

  it('shows a progress bar reflecting the marked slots', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 2, reps: 12 },
        { exerciseId: 'e1', sets: 2, reps: 8 },
      ]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    const bar = wrapper.find('.run-progress-bar')
    expect(bar.attributes('aria-valuenow')).toBe('0')
    expect(bar.find('.run-progress-fill').attributes('style')).toContain('width: 0%')

    await wrapper.findAll('.run-slot')[0].trigger('click')
    await wrapper.findAll('.run-slot')[0].trigger('click')
    expect(bar.attributes('aria-valuenow')).toBe('1')
    expect(bar.find('.run-progress-fill').attributes('style')).toContain('width: 50%')
  })

  it('highlights the next undone slot while running and moves the highlight after marking', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 1, reps: 12 },
        { exerciseId: 'e1', sets: 1, reps: 8 },
        { exerciseId: 'e1', sets: 1, reps: 6 },
      ]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    const slots = () => wrapper.findAll('.run-slot')
    expect(slots()[0].classes()).not.toContain('run-slot-next')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    expect(slots()[0].classes()).toContain('run-slot-next')
    expect(slots()[0].attributes('aria-current')).toBe('step')
    expect(slots()[1].attributes('aria-current')).toBeUndefined()

    await slots()[0].trigger('click')
    expect(slots()[0].classes()).not.toContain('run-slot-next')
    expect(slots()[1].classes()).toContain('run-slot-next')
  })

  it('restores the running rest countdown after a remount', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    ])

    const first = await mountAt('/workouts/w1/run')
    await first.wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await first.wrapper.find('.run-rest-start').trigger('click')
    expect(first.wrapper.find('.run-rest').exists()).toBe(true)

    await vi.waitFor(() => expect(timerStore.get()?.rest?.endsAt).toBeDefined())

    first.wrapper.unmount()

    const second = await mountAt('/workouts/w1/run')
    expect(second.wrapper.find('.run-rest').exists()).toBe(true)
    await vi.advanceTimersByTimeAsync(61_000)
    expect(second.wrapper.find('.run-rest-count').text()).toBe('00:00')
  })

  it('restores the running rest countdown from the database after an app restart', async () => {
    fakeClock('2026-12-03T10:00:00')
    await saveExercise(exercise('e1', 'Plank'))
    await saveWorkout(
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    )

    const first = await mountAt('/workouts/w1/run')
    await first.wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await first.wrapper.find('.run-rest-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()?.rest?.endsAt).toBeDefined())
    first.wrapper.unmount()

    timerStore.set(null)
    await loadAll()

    const second = await mountAt('/workouts/w1/run')
    expect(second.wrapper.find('.run-rest').exists()).toBe(true)
  })

  it('drops the rest countdown if it expired while the page was away', async () => {
    fakeClock('2026-12-03T10:00:00')
    await saveExercise(exercise('e1', 'Plank'))
    await saveWorkout(
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    )

    const first = await mountAt('/workouts/w1/run')
    await first.wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await first.wrapper.find('.run-rest-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()?.rest?.endsAt).toBeDefined())
    vi.advanceTimersByTime(70_000)
    await flushPromises()
    first.wrapper.unmount()

    timerStore.set(null)
    await loadAll()

    const second = await mountAt('/workouts/w1/run')
    expect(second.wrapper.find('.run-rest').exists()).toBe(false)
    await vi.waitFor(() => expect(timerStore.get()?.rest).toEqual({ endsAt: null, paused: null }))
  })

  it('restores slot marks after a remount and clears them on finish', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 2, reps: 12 }])])

    const first = await mountAt('/workouts/w1/run')
    await first.wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await first.wrapper.findAll('.run-slot')[0].trigger('click')
    await vi.waitFor(() => expect(timerStore.get()?.marks?.sets?.[0]).toBe(1))
    expect(first.wrapper.find('.run-slot-sets').text()).toBe('1 из 2')

    first.wrapper.unmount()

    const second = await mountAt('/workouts/w1/run')
    expect(second.wrapper.find('.run-timer').exists()).toBe(true)
    expect(second.wrapper.find('.run-slot-sets').text()).toBe('1 из 2')
    expect(second.wrapper.findAll('.run-slot')[0].classes()).not.toContain('run-slot-done')

    await second.wrapper.find('.run-finish').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).toBeNull())
  })

  it('restores marks from the database after an app restart, not just a remount', async () => {
    fakeClock('2026-12-03T10:00:00')

    await saveExercise(exercise('e1', 'Squats'))
    await saveWorkout(workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 2, reps: 12 }]))

    const first = await mountAt('/workouts/w1/run')
    await first.wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await first.wrapper.findAll('.run-slot')[0].trigger('click')
    await vi.waitFor(() => expect(timerStore.get()?.marks?.sets?.[0]).toBe(1))
    first.wrapper.unmount()

    timerStore.set(null)
    await loadAll()

    const second = await mountAt('/workouts/w1/run')
    expect(second.wrapper.find('.run-timer').exists()).toBe(true)
    expect(second.wrapper.find('.run-slot-sets').text()).toBe('1 из 2')
  })

  it('drops restored marks that no longer fit the workout slots', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 2, reps: 12 }])])

    const first = await mountAt('/workouts/w1/run')
    await first.wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    await saveTimerRun({ marks: { done: [0, 5], sets: { 0: 9 } } })
    first.wrapper.unmount()

    const second = await mountAt('/workouts/w1/run')

    expect(second.wrapper.find('.run-slot-done').exists()).toBe(false)
    expect(second.wrapper.find('.run-slot-sets').exists()).toBe(false)
    await vi.waitFor(() => expect(timerStore.get()?.marks).toEqual({ done: [], sets: {}, skipped: [] }))
  })

  it('stops the running timer when the workout is deleted mid-run', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 2, reps: 12 }])])

    const { wrapper } = await mountAt('/workouts/w1/run')
    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    workoutsStore.set([])

    await vi.waitFor(() => expect(timerStore.get()).toBeNull())
    expect(wrapper.text()).toContain('Тренировка не найдена')
  })

  it('clears the slot marks when the workout finishes', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await wrapper.findAll('.run-slot')[0].trigger('click')
    await wrapper.findAll('.run-slot')[0].trigger('click')
    await wrapper.findAll('.run-slot')[0].trigger('click')
    expect(wrapper.find('.run-slot-done').exists()).toBe(true)

    await wrapper.find('.run-finish').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).toBeNull())
    expect(wrapper.find('.run-slot-done').exists()).toBe(false)
  })

  it('starting the rest countdown does not toggle the slot mark', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await wrapper.find('.run-rest-start').trigger('click')

    expect(wrapper.find('.run-slot-done').exists()).toBe(false)
    expect(wrapper.find('.run-rest').exists()).toBe(true)
  })

  it('shows the next undone exercise during the rest countdown', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Squats'), exercise('e2', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 },
        { exerciseId: 'e2', sets: 3, reps: 12 },
      ]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await wrapper.find('.run-rest-start').trigger('click')

    expect(wrapper.find('.run-rest-next').text()).toBe('дальше: Squats')

    for (let i = 0; i < 3; i += 1) await wrapper.findAll('.run-slot')[0].trigger('click')
    expect(wrapper.find('.run-rest-next').text()).toBe('дальше: Plank')
  })

  it('marking a slot with rest starts the countdown automatically', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 },
        { exerciseId: 'e1', sets: 3, reps: 12 },
      ]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    for (let i = 0; i < 3; i += 1) await wrapper.findAll('.run-slot')[0].trigger('click')
    expect(wrapper.findAll('.run-slot')[0].classes()).toContain('run-slot-done')
    expect(wrapper.find('.run-rest').exists()).toBe(true)

    const before = wrapper.find('.run-rest-count').text()
    await wrapper.findAll('.run-slot')[1].trigger('click')
    expect(wrapper.find('.run-rest-count').text()).toBe(before)
  })

  it('does not start rest after the last slot closes', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 1, seconds: 60, restSeconds: 60 },
        { exerciseId: 'e1', sets: 1, seconds: 60, restSeconds: 60 },
      ]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    await wrapper.findAll('.run-slot')[0].trigger('click')
    expect(wrapper.find('.run-rest').exists()).toBe(true)

    await wrapper.findAll('.run-slot')[1].trigger('click')
    expect(wrapper.find('.run-rest').exists()).toBe(false)
    expect(wrapper.find('.run-all-done').exists()).toBe(true)
  })

  it('unmarking a slot does not start rest', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [
        { exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 },
        { exerciseId: 'e1', sets: 3, reps: 12 },
      ]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())

    const slot = wrapper.findAll('.run-slot')[0]
    for (let i = 0; i < 3; i += 1) await slot.trigger('click')
    expect(wrapper.find('.run-rest').exists()).toBe(true)

    await wrapper.find('.run-rest').trigger('click')
    expect(wrapper.find('.run-rest').exists()).toBe(false)

    await wrapper.findAll('.run-slot')[0].trigger('click')
    expect(wrapper.find('.run-rest').exists()).toBe(false)
  })

  it('extends the running rest countdown by 30 seconds', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    ])
    const { wrapper } = await mountAt('/workouts/w1/run')

    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await wrapper.find('.run-rest-start').trigger('click')
    const before = restSecondsOf(wrapper)

    await wrapper.find('.run-rest-extend').trigger('click')

    const after = restSecondsOf(wrapper)
    expect(after).toBeGreaterThanOrEqual(before + 29)
    expect(after).toBeLessThanOrEqual(before + 31)

    vi.advanceTimersByTime(91_000)
    await flushPromises()
    expect(wrapper.find('.run-rest-count').text()).toBe('00:00')
  })

  it('requests a wake lock on start and releases it on finish', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const release = vi.fn()
    const request = vi.fn(async () => ({ release }))
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })

    const { wrapper } = await mountAt('/workouts/w1/run')
    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    expect(request).toHaveBeenCalledWith('screen')

    await wrapper.find('.run-finish').trigger('click')
    await vi.waitFor(() => expect(release).toHaveBeenCalled())
    delete (navigator as unknown as { wakeLock?: unknown }).wakeLock
  })

  it('re-requests the wake lock when the page becomes visible again mid-run', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    const request = vi.fn(async () => ({ release: vi.fn() }))
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })

    const { wrapper } = await mountAt('/workouts/w1/run')
    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))

    Object.defineProperty(document, 'visibilityState', {
      value: 'hidden',
      configurable: true,
    })
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(request).toHaveBeenCalledTimes(1)

    Object.defineProperty(document, 'visibilityState', {
      value: 'visible',
      configurable: true,
    })
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(request).toHaveBeenCalledTimes(2)
    delete (navigator as unknown as { wakeLock?: unknown }).wakeLock
  })

  it('vibrates when the rest countdown reaches zero', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    ])
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })

    const { wrapper } = await mountAt('/workouts/w1/run')
    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await wrapper.find('.run-rest-start').trigger('click')

    vi.advanceTimersByTime(61_000)
    await flushPromises()

    expect(vibrate).toHaveBeenCalled()
    delete (navigator as unknown as { vibrate?: unknown }).vibrate
  })

  it('beeps when the rest countdown reaches zero', async () => {
    fakeClock('2026-12-03T10:00:00')
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, seconds: 60, restSeconds: 60 }]),
    ])
    const start = vi.fn()
    const stop = vi.fn()
    class FakeAudioContext {
      currentTime = 0
      destination = {}
      createOscillator = () => {
        const gainNode = {
          gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
          connect: vi.fn(),
        }
        return {
          frequency: { value: 0 },
          connect: vi.fn(() => gainNode),
          start,
          stop,
          set onended(_handler: unknown) {},
        }
      }
      createGain = () => ({
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
      })
    }
    vi.stubGlobal('AudioContext', FakeAudioContext)

    const { wrapper } = await mountAt('/workouts/w1/run')
    await wrapper.find('.run-start').trigger('click')
    await vi.waitFor(() => expect(timerStore.get()).not.toBeNull())
    await wrapper.find('.run-rest-start').trigger('click')

    vi.advanceTimersByTime(61_000)
    await flushPromises()

    expect(start).toHaveBeenCalledTimes(1)
    expect(stop).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  it('shows a running-workout banner when the timer runs for another workout', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([
      workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }]),
      workout('w2', 'Cardio', []),
    ])
    timerStore.set({ workoutId: 'w2', startedAt: Date.now() })

    const { wrapper } = await mountAt('/workouts/w1/run')

    expect(wrapper.find('.run-banner').exists()).toBe(true)
    expect(wrapper.find('.run-banner-text').text()).toBe('Идёт: Cardio')

    await wrapper.find('.run-banner').trigger('click')
    await vi.waitFor(() => expect(wrapper.vm.$route.path).toBe('/workouts/w2/run'))
    await vi.waitFor(() => expect(wrapper.find('.run-banner').exists()).toBe(false))
  })

  it('hides the running-workout banner on the workout it belongs to', async () => {
    fakeClock('2026-12-03T10:00:00')
    workoutsStore.set([workout('w1', 'Strength', [{ exerciseId: 'e1', sets: 3, reps: 12 }])])
    timerStore.set({ workoutId: 'w1', startedAt: Date.now() })

    const { wrapper } = await mountAt('/workouts/w1/run')

    expect(wrapper.find('.run-banner').exists()).toBe(false)
  })
})
