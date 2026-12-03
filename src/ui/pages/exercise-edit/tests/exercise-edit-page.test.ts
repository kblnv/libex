import 'fake-indexeddb/auto'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/ui/App.vue'
import { db } from '@/infra'
import { exercisesStore, executionsStore, saveExercise, workoutsStore } from '@/ui/store'
import type { Exercise } from '@/domain/exercises'
import ExerciseEditPage from '@/ui/pages/exercise-edit/index.vue'
import PhotoPicker from '@/ui/pages/exercise-edit/components/photo-picker.vue'
import { routes } from '@/ui/router'

vi.mock('@/domain/data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/domain/data')>()
  return {
    ...actual,
    compressImage: vi.fn(async () => new Blob(['compressed'], { type: 'image/jpeg' })),
  }
})

enableAutoUnmount(afterEach)

const exercise = (id: string, name: string, description = ''): Exercise => ({
  id,
  name,
  description,
})

async function mountAt(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] } })
  return { wrapper, router }
}

beforeEach(async () => {
  vi.clearAllMocks()
  await db.delete()
  await db.open()
  exercisesStore.set([])
  executionsStore.set([])
  workoutsStore.set([])
})

describe('ExerciseEditPage', () => {
  it('routes /exercises/new and /exercises/:id to the editor', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })

    const load = router.resolve('/exercises/new').matched[0]?.components?.default as () => Promise<{ default: unknown }>
    const loadById = router.resolve('/exercises/e1').matched[0]?.components?.default as () => Promise<{ default: unknown }>
    expect((await load()).default).toBe(ExerciseEditPage)
    expect((await loadById()).default).toBe(ExerciseEditPage)
  })

  it('saves a new exercise and returns to the library', async () => {
    const { wrapper, router } = await mountAt('/exercises/new')

    await wrapper.find('input[type="text"]').setValue('Plank')
    await wrapper.find('textarea').setValue('Keep back straight')
    await wrapper.find('input[type="url"]').setValue('https://example.com/plank.jpg')
    await wrapper.find('form').trigger('submit')

    await vi.waitFor(() =>
      expect(exercisesStore.get()).toMatchObject([
        {
          name: 'Plank',
          description: 'Keep back straight',
          photoLink: 'https://example.com/plank.jpg',
        },
      ]),
    )
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/exercises'))
  })

  it('saves a newly picked photo and leaves without the leave dialog', async () => {
    await saveExercise(exercise('e1', 'Squats'))
    const { wrapper, router } = await mountAt('/exercises/e1')

    await wrapper.find('button[aria-label="Редактирование"]').trigger('click')
    wrapper.findComponent(PhotoPicker).vm.$emit('select', new Blob(['x'], { type: 'image/png' }))
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/exercises'))
    expect(wrapper.find('.leave-dialog').exists()).toBe(false)
    await vi.waitFor(() =>
      expect(exercisesStore.get()[0]?.photoBlob).toBeInstanceOf(Blob),
    )
  })

  it('saves the video link and shows the video in view mode', async () => {
    const { wrapper, router } = await mountAt('/exercises/new')

    await wrapper.find('input[type="text"]').setValue('Plank')
    const videoInput = wrapper.findAll('input[type="url"]')[1]!
    await videoInput.setValue('https://example.com/plank.mp4')
    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/exercises'))

    const id = exercisesStore.get()[0]!.id
    const view = await mountAt(`/exercises/${id}`)
    await vi.waitFor(() => {
      const video = view.wrapper.find('video.view-video')
      expect(video.exists()).toBe(true)
      expect(video.attributes('src')).toBe('https://example.com/plank.mp4')
    })
  })

  it('shows an external video link instead of a player for non-file links', async () => {
    const { wrapper, router } = await mountAt('/exercises/new')

    await wrapper.find('input[type="text"]').setValue('Plank')
    const videoInput = wrapper.findAll('input[type="url"]')[1]!
    await videoInput.setValue('https://youtube.com/watch?v=1')
    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/exercises'))

    const id = exercisesStore.get()[0]!.id
    const view = await mountAt(`/exercises/${id}`)
    await vi.waitFor(() => {

      expect(view.wrapper.find('video.view-video').exists()).toBe(false)
      const link = view.wrapper.find('a.view-video-link')
      expect(link.exists()).toBe(true)
      expect(link.attributes('href')).toBe('https://youtube.com/watch?v=1')
    })
  })

  it('prepends https:// to a video link saved without a scheme', async () => {
    const { wrapper, router } = await mountAt('/exercises/new')

    await wrapper.find('input[type="text"]').setValue('Plank')
    const videoInput = wrapper.findAll('input[type="url"]')[1]!
    await videoInput.setValue('example.com/plank.mp4')
    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/exercises'))

    expect(exercisesStore.get()[0]).toMatchObject({ videoLink: 'https://example.com/plank.mp4' })
  })

  it('does not save an exercise without a name', async () => {
    const { wrapper } = await mountAt('/exercises/new')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(exercisesStore.get()).toEqual([])
    expect(wrapper.text()).toContain('Введите название')

    expect(wrapper.find('.error').attributes('role')).toBe('alert')
    const name = wrapper.find('input[name="exercise-name"]')
    expect(name.attributes('aria-invalid')).toBe('true')
    expect(name.attributes('aria-describedby')).toBe('form-error')
  })

  it('opens an existing exercise in view mode and switches to edit', async () => {
    await saveExercise(exercise('e1', 'Squats', 'Legs'))
    const { wrapper } = await mountAt('/exercises/e1')

    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.text()).toContain('Legs')
    expect(wrapper.find('.crumb-link').attributes('href')).toBe('/exercises')

    await wrapper.find('button[aria-label="Редактирование"]').trigger('click')

    expect(wrapper.find('form').exists()).toBe(true)
    expect((wrapper.find('input[type="text"]').element as HTMLInputElement).value).toBe('Squats')
  })

  it('opens a large photo preview on click and closes it', async () => {
    await saveExercise({
      ...exercise('e1', 'Squats', 'Legs'),
      photoBlob: new Blob(['x'], { type: 'image/png' }),
    })
    const { wrapper } = await mountAt('/exercises/e1')

    expect(wrapper.find('.photo-dialog').exists()).toBe(false)
    await wrapper.find('.view-photo-button').trigger('click')

    expect(wrapper.find('.photo-dialog').attributes('data-state')).toBe('open')
    expect(wrapper.find('.photo-dialog-img').exists()).toBe(true)

    await wrapper.find('.photo-dialog-close').trigger('click')
    await flushPromises()
    expect(wrapper.find('.photo-dialog').exists()).toBe(false)
  })

  it('hides the photo and zoom when the linked photo fails to load', async () => {
    await saveExercise({
      ...exercise('e1', 'Squats', 'Legs'),
      photoLink: 'https://gone.test/squats.jpg',
    })
    const { wrapper } = await mountAt('/exercises/e1')

    expect(wrapper.find('.view-photo-button').exists()).toBe(true)

    await wrapper.find('.view-photo').trigger('error')

    expect(wrapper.find('.view-photo-button').exists()).toBe(false)

    expect(wrapper.text()).toContain('Legs')
  })

  it('deletes an exercise only after confirming in the dialog opened from the kebab menu', async () => {
    await saveExercise(exercise('e1', 'Squats', 'Legs'))
    const { wrapper, router } = await mountAt('/exercises/e1')

    await wrapper.find('button[aria-label="Дополнительно"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('.form-actions .button-danger').exists()).toBe(false)
    await wrapper.findAll('.menu-item').find((node) => node.text() === 'Удалить')!.trigger('click')
    await flushPromises()

    expect(wrapper.find('.dialog-content').attributes('data-state')).toBe('open')
    expect(wrapper.text()).toContain('уберут из всех тренировок')
    expect(wrapper.find('.dialog-used-list').exists()).toBe(false)
    expect(exercisesStore.get()).toHaveLength(1)

    await wrapper.find('.dialog-content .button-danger').trigger('click')

    await vi.waitFor(() => expect(exercisesStore.get()).toEqual([]))
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/exercises'))
  })

  it('names the workouts the exercise will be removed from in the delete dialog', async () => {
    await saveExercise(exercise('e1', 'Squats', 'Legs'))
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }], weekdays: [] },
      { id: 'w2', name: 'Core', slots: [{ exerciseId: 'e2', sets: 1, seconds: 30 }], weekdays: [] },
    ])
    const { wrapper } = await mountAt('/exercises/e1')

    await wrapper.find('button[aria-label="Дополнительно"]').trigger('click')
    await flushPromises()
    await wrapper.findAll('.menu-item').find((node) => node.text() === 'Удалить')!.trigger('click')
    await flushPromises()

    expect(wrapper.find('.dialog-used-list').text()).toBe('Сейчас входит в: Strength')
  })

  it('kebab menu duplicates the exercise into a new one with a copied name', async () => {
    await saveExercise(exercise('e1', 'Squats', 'Legs'))
    const { wrapper, router } = await mountAt('/exercises/e1')

    await wrapper.find('button[aria-label="Дополнительно"]').trigger('click')
    await flushPromises()

    const item = wrapper.findAll('.menu-item').find((node) => node.text() === 'Дублировать')!
    expect(item).toBeDefined()
    await item.trigger('click')

    await vi.waitFor(() => expect(exercisesStore.get().length).toBe(2))
    const [copy] = exercisesStore.get().filter((e) => e.id !== 'e1')
    expect(copy).toMatchObject({ name: 'Squats (копия)', description: 'Legs' })
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(`/exercises/${copy.id}`))
    await vi.waitFor(() => expect(wrapper.find('h1').text()).toBe('Squats (копия)'))

    expect(exercisesStore.get().some((e) => e.id === 'e1')).toBe(true)
  })

  it('shows the usage count and last done date in view mode', async () => {
    await saveExercise(exercise('e1', 'Squats', 'Legs'))
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3 }], weekdays: [] },
      { id: 'w2', name: 'Other', slots: [{ exerciseId: 'e2', sets: 1 }], weekdays: [] },
    ])
    executionsStore.set([
      { id: 'x1', workoutId: 'w1', workoutName: 'Strength', date: '2026-12-03' },
      { id: 'x2', workoutId: 'w1', workoutName: 'Strength', date: '2026-11-20', durationSeconds: 600 },
      { id: 'x3', workoutId: 'w2', workoutName: 'Other', date: '2026-12-01' },
    ])

    const { wrapper } = await mountAt('/exercises/e1')

    const usage = wrapper.find('.view-usage')
    expect(usage.text()).toContain('2 выполнения')
    expect(usage.text()).toContain('последний раз 3 дек.')
  })

  it('renders six weekly trend bars and fills only the used weeks', async () => {
    await saveExercise(exercise('e1', 'Squats', 'Legs'))
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3 }], weekdays: [] },
    ])
    executionsStore.set([
      { id: 'x1', workoutId: 'w1', workoutName: 'Strength', date: '2026-12-03' },
      { id: 'x2', workoutId: 'w1', workoutName: 'Strength', date: '2026-12-01' },
      { id: 'x3', workoutId: 'w1', workoutName: 'Strength', date: '2026-11-20' },
    ])

    const { wrapper } = await mountAt('/exercises/e1')

    const bars = wrapper.findAll('.trend-bar')
    expect(bars).toHaveLength(6)
    expect(bars.filter((bar) => bar.classes().includes('trend-bar-filled'))).toHaveLength(2)
    expect(wrapper.find('.trend-caption').text()).toBe('За последние 6 недель')
  })

  it('hides the trend for an exercise with no executions', async () => {
    await saveExercise(exercise('e1', 'Squats', 'Legs'))
    const { wrapper } = await mountAt('/exercises/e1')

    expect(wrapper.find('.view-trend').exists()).toBe(false)
  })

  it('hides the usage line for an exercise with no executions', async () => {
    await saveExercise(exercise('e1', 'Squats', 'Legs'))
    const { wrapper } = await mountAt('/exercises/e1')

    expect(wrapper.find('.view-usage').exists()).toBe(false)
  })

  it('lists the workouts that contain the exercise with links to them', async () => {
    await saveExercise(exercise('e1', 'Squats', 'Legs'))
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3 }], weekdays: [] },
      { id: 'w2', name: 'Core', slots: [{ exerciseId: 'e2', sets: 1 }], weekdays: [] },
      {
        id: 'w3',
        name: 'Full body',
        slots: [{ exerciseId: 'e2', sets: 1 }, { exerciseId: 'e1', sets: 2 }],
        weekdays: [],
      },
    ])

    const { wrapper } = await mountAt('/exercises/e1')

    const links = wrapper.findAll('.used-link')
    expect(links.map((node) => node.text())).toEqual(['Full body', 'Strength'])
    expect(links.map((node) => node.attributes('href'))).toEqual(['/workouts/w3', '/workouts/w1'])
    expect(wrapper.find('.field-label').text()).toBe('В тренировках')
  })

  it('hides the workouts section for an exercise used nowhere', async () => {
    await saveExercise(exercise('e1', 'Squats', 'Legs'))
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e2', sets: 3 }], weekdays: [] },
    ])

    const { wrapper } = await mountAt('/exercises/e1')

    expect(wrapper.find('.view-used').exists()).toBe(false)
  })
})
