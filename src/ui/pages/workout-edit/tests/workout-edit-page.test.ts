import 'fake-indexeddb/auto'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/ui/App.vue'
import { db, listWorkouts } from '@/infra'
import { assignmentsStore, exercisesStore, executionsStore, timerStore, workoutsStore } from '@/ui/store'
import type { Exercise } from '@/domain/exercises'
import WorkoutEditPage from '@/ui/pages/workout-edit/index.vue'
import WorkoutsPage from '@/ui/pages/workouts/index.vue'
import { routes } from '@/ui/router'

enableAutoUnmount(afterEach)

const exercise = (id: string, name: string): Exercise => ({ id, name, description: '' })

async function mountAt(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] } })
  return { wrapper, router }
}

function saveButton(wrapper: VueWrapper) {
  return wrapper.find('.form-actions .button-primary').element as HTMLButtonElement
}

async function addSlot(wrapper: VueWrapper) {
  await wrapper.find('.add-slot').trigger('click')
  await flushPromises()
}

beforeEach(async () => {
  await db.delete()
  await db.open()
  exercisesStore.set([])
  workoutsStore.set([])
  executionsStore.set([])
  assignmentsStore.set([])
})

describe('WorkoutEditPage', () => {
  it('names its form fields for accessibility tools', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    const { wrapper } = await mountAt('/workouts/new')

    expect(wrapper.find('input[name="workout-name"]').exists()).toBe(true)
    expect(wrapper.findAll('input[name="workout-weekdays"]').length).toBe(7)

    await addSlot(wrapper)
    expect(wrapper.find('select[name="slot-exercise"]').exists()).toBe(true)
    expect(wrapper.find('input[name="slot-sets"]').exists()).toBe(true)
    expect(wrapper.find('input[name="slot-reps"]').exists()).toBe(true)
    expect(wrapper.find('input[name="slot-rest"]').exists()).toBe(true)
  })

  it('routes /workouts and /workouts/* to the workouts pages', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })

    const loadWorkouts = router.resolve('/workouts').matched[0]?.components?.default as () => Promise<{ default: unknown }>
    const loadEdit = router.resolve('/workouts/new').matched[0]?.components?.default as () => Promise<{ default: unknown }>
    const loadById = router.resolve('/workouts/w1').matched[0]?.components?.default as () => Promise<{ default: unknown }>
    expect((await loadWorkouts()).default).toBe(WorkoutsPage)
    expect((await loadEdit()).default).toBe(WorkoutEditPage)
    expect((await loadById()).default).toBe(WorkoutEditPage)
  })

  it('saves a workout without slots', async () => {
    const { wrapper, router } = await mountAt('/workouts/new')

    await wrapper.find('.name-input').setValue('Rest day')
    expect(saveButton(wrapper).disabled).toBe(false)

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/workouts'))

    const [saved] = await listWorkouts()
    expect(saved).toMatchObject({ name: 'Rest day', slots: [] })
  })

  it('asks before leaving with unsaved edits and stays on cancel', async () => {    const { wrapper, router } = await mountAt('/workouts/new')

    await wrapper.find('.name-input').setValue('Draft')
    expect(wrapper.findComponent(WorkoutEditPage).exists()).toBe(true)

    void router.push('/workouts')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/workouts/new')

    await wrapper.find('.leave-dialog .button-secondary').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/workouts/new')
    expect(wrapper.findComponent(WorkoutEditPage).exists()).toBe(true)

    void router.push('/workouts')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/workouts/new')
    await wrapper.find('.leave-dialog .button-danger').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/workouts')
  })

  it('saves and leaves without the leave dialog after a cancelled navigation', async () => {
    const { wrapper, router } = await mountAt('/workouts/new')

    await wrapper.find('.name-input').setValue('Draft')

    void router.push('/workouts')
    await flushPromises()
    await wrapper.find('.leave-dialog .button-secondary').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/workouts/new')

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/workouts'))
    expect(wrapper.find('.leave-dialog').exists()).toBe(false)
  })

  it('blocks saving while a slot has neither reps nor seconds', async () => {    exercisesStore.set([exercise('e1', 'Squats')])
    const { wrapper } = await mountAt('/workouts/new')

    await wrapper.find('.name-input').setValue('Strength')
    await addSlot(wrapper)

    expect(wrapper.find('.slot-reps').exists()).toBe(true)
    expect(saveButton(wrapper).disabled).toBe(true)
    expect(wrapper.text()).toContain('Укажите повторения или секунды')

    await wrapper.find('.slot-reps').setValue('10')
    expect(saveButton(wrapper).disabled).toBe(false)
  })

  it('blocks saving when sets=0', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    const { wrapper } = await mountAt('/workouts/new')

    await wrapper.find('.name-input').setValue('Strength')
    await addSlot(wrapper)
    await wrapper.find('.slot-reps').setValue('10')
    await wrapper.find('.slot-sets').setValue('0')

    expect(saveButton(wrapper).disabled).toBe(true)
    expect(wrapper.text()).toContain('Укажите повторения или секунды')
  })

  it('blocks saving when reps=0', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    const { wrapper } = await mountAt('/workouts/new')

    await wrapper.find('.name-input').setValue('Strength')
    await addSlot(wrapper)
    await wrapper.find('.slot-reps').setValue('0')

    expect(saveButton(wrapper).disabled).toBe(true)
    expect(wrapper.text()).toContain('Укажите повторения или секунды')
  })

  it('blocks saving with negative rest', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    const { wrapper } = await mountAt('/workouts/new')

    await wrapper.find('.name-input').setValue('Strength')
    await addSlot(wrapper)
    await wrapper.find('.slot-reps').setValue('10')
    await wrapper.find('.slot-rest').setValue('-5')

    expect(saveButton(wrapper).disabled).toBe(true)
    expect(wrapper.text()).toContain('Укажите отдых 0 или больше')

    await wrapper.find('.slot-rest').setValue('60')
    expect(saveButton(wrapper).disabled).toBe(false)
  })

  it('saves a slot in seconds mode', async () => {
    exercisesStore.set([exercise('e1', 'Plank')])
    const { wrapper, router } = await mountAt('/workouts/new')

    await wrapper.find('.name-input').setValue('Plank-workout')
    await addSlot(wrapper)
    await wrapper.find('.slot-mode-toggle').setValue(true)
    await flushPromises()
    await wrapper.find('.slot-seconds').setValue('45')

    expect(saveButton(wrapper).disabled).toBe(false)

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/workouts'))

    const [saved] = await listWorkouts()
    expect(saved.slots).toEqual([{ exerciseId: 'e1', sets: 1, seconds: 45 }])
  })

  it('↑/↓ reorder slots and saving persists the order', async () => {
    exercisesStore.set([exercise('e1', 'Squats'), exercise('e2', 'Plank')])
    const { wrapper, router } = await mountAt('/workouts/new')

    await wrapper.find('.name-input').setValue('Strength')
    await addSlot(wrapper)
    await addSlot(wrapper)

    const selects = wrapper.findAll('.slot-exercise')
    await selects[1].setValue('e2')
    const reps = wrapper.findAll('.slot-reps')
    await reps[0].setValue('10')
    await reps[1].setValue('30')

    const order = () =>
      wrapper
        .findAll('.slot-exercise')
        .map((select) => (select.element as HTMLSelectElement).value)

    expect(order()).toEqual(['e1', 'e2'])

    await wrapper.findAll('.slot-down')[0].trigger('click')
    expect(order()).toEqual(['e2', 'e1'])

    await wrapper.findAll('.slot-up')[1].trigger('click')
    expect(order()).toEqual(['e1', 'e2'])

    await wrapper.findAll('.slot-up')[1].trigger('click')
    expect(order()).toEqual(['e2', 'e1'])

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/workouts'))

    const [saved] = await listWorkouts()
    expect(saved.slots.map((slot) => slot.exerciseId)).toEqual(['e2', 'e1'])
    expect(saved.slots.map((slot) => slot.reps)).toEqual([30, 10])
  })

  it('day checkboxes write weekdays (mon=0…sun=6)', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    const { wrapper, router } = await mountAt('/workouts/new')

    await wrapper.find('.name-input').setValue('Strength')
    await addSlot(wrapper)
    await wrapper.find('.slot-reps').setValue('10')

    const days = wrapper.findAll('.weekday-checkbox')
    expect(days).toHaveLength(7)
    await days[0].setValue(true)
    await days[2].setValue(true)

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/workouts'))

    const [saved] = await listWorkouts()
    expect(saved.weekdays).toEqual([0, 2])
  })

  it('shows a workout with a breadcrumb back to /workouts', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }], weekdays: [0] },
    ])

    const { wrapper } = await mountAt('/workouts/w1')

    const crumb = wrapper.find('.crumb-link')
    expect(crumb.attributes('href')).toBe('/workouts')
    expect(crumb.text()).toContain('Тренировки')
    expect(wrapper.find('h1').text()).toBe('Strength')
  })

  it('opens an existing workout in view mode with a Start button', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3, reps: 12, restSeconds: 60 }], weekdays: [0] },
    ])

    const { wrapper } = await mountAt('/workouts/w1')

    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.find('.view-slot-name').text()).toBe('Squats')
    expect(wrapper.find('.view-slot-link').attributes('href')).toBe('/exercises/e1')
    expect(wrapper.text()).toContain('3 × 12')
    expect(wrapper.text()).toContain('отдых 60 сек')
    expect(wrapper.find('.workout-start').attributes('href')).toBe('/workouts/w1/run')
  })

  it('edit icon switches to edit mode; the eye icon returns to view without saving', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }], weekdays: [] },
    ])

    const { wrapper } = await mountAt('/workouts/w1')

    expect(wrapper.find('form').exists()).toBe(false)

    await wrapper.find('button[aria-label="Редактирование"]').trigger('click')
    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.find('.form-actions .button-primary').exists()).toBe(true)

    await wrapper.find('.name-input').setValue('Renamed')
    await wrapper.find('button[aria-label="Просмотр"]').trigger('click')

    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.find('h1').text()).toBe('Strength')
  })

  it('kebab menu opens the delete dialog and removes the workout after confirmation', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }], weekdays: [] },
    ])

    const { wrapper, router } = await mountAt('/workouts/w1')

    await wrapper.find('button[aria-label="Дополнительно"]').trigger('click')
    await flushPromises()

    const item = wrapper.findAll('.menu-item').find((node) => node.text() === 'Удалить')!
    expect(item).toBeDefined()
    await item.trigger('click')
    await flushPromises()

    expect(wrapper.find('.dialog-content').attributes('data-state')).toBe('open')

    await wrapper.find('.dialog-content .button-danger').trigger('click')
    await vi.waitFor(() => expect(workoutsStore.get()).toEqual([]))
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/workouts'))
  })

  it('cancels the running timer when its workout is deleted', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }], weekdays: [] },
    ])
    timerStore.set({ workoutId: 'w1', startedAt: Date.now() - 60_000 })

    const { wrapper } = await mountAt('/workouts/w1')

    await wrapper.find('button[aria-label="Дополнительно"]').trigger('click')
    await flushPromises()
    const item = wrapper.findAll('.menu-item').find((node) => node.text() === 'Удалить')!
    await item.trigger('click')
    await flushPromises()
    await wrapper.find('.dialog-content .button-danger').trigger('click')

    await vi.waitFor(() => expect(timerStore.get()).toBeNull())
  })

  it('keeps the timer running when a different workout is deleted', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }], weekdays: [] },
    ])
    timerStore.set({ workoutId: 'w2', startedAt: Date.now() - 60_000 })

    const { wrapper } = await mountAt('/workouts/w1')

    await wrapper.find('button[aria-label="Дополнительно"]').trigger('click')
    await flushPromises()
    const item = wrapper.findAll('.menu-item').find((node) => node.text() === 'Удалить')!
    await item.trigger('click')
    await flushPromises()
    await wrapper.find('.dialog-content .button-danger').trigger('click')

    await vi.waitFor(() => expect(workoutsStore.get()).toEqual([]))
    expect(timerStore.get()).toEqual({ workoutId: 'w2', startedAt: expect.any(Number) })
  })

  it('shows the latest executions in the history section, newest first', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }], weekdays: [] },
    ])
    executionsStore.set([
      { id: 'e-old', workoutId: 'w1', workoutName: 'Strength', date: '2026-11-20', durationSeconds: 1500 },
      { id: 'e-mid', workoutId: 'w1', workoutName: 'Strength', date: '2026-12-01' },
      { id: 'e-new', workoutId: 'w1', workoutName: 'Strength', date: '2026-12-03', durationSeconds: 2700 },
      { id: 'e-other', workoutId: 'w2', workoutName: 'Other', date: '2026-12-02', durationSeconds: 600 },
    ])

    const { wrapper } = await mountAt('/workouts/w1')

    const items = wrapper.findAll('.history-item')
    expect(items.map((node) => node.find('.history-date').text())).toEqual([
      '3 дек.',
      '1 дек.',
      '20 нояб.',
    ])
    expect(items.map((node) => node.find('.history-mark').text())).toEqual([
      '✓ 45 мин',
      '✓',
      '✓ 25 мин',
    ])
  })

  it('has no history section without executions', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }], weekdays: [] },
    ])

    const { wrapper } = await mountAt('/workouts/w1')

    expect(wrapper.find('.history-list').exists()).toBe(false)
  })

  it('shows the planned duration from seconds-mode slots and rest', async () => {
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      {
        id: 'w1',
        name: 'Core',
        slots: [
          { exerciseId: 'e1', sets: 2, seconds: 30, restSeconds: 30 },
          { exerciseId: 'e1', sets: 3, reps: 10 },
        ],
        weekdays: [],
      },
    ])

    const { wrapper } = await mountAt('/workouts/w1')

    expect(wrapper.find('.view-planned').text()).toBe('~2 минуты')
  })

  it('hides the planned duration when slots carry no time', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }], weekdays: [] },
    ])

    const { wrapper } = await mountAt('/workouts/w1')

    expect(wrapper.find('.view-planned').exists()).toBe(false)
  })

  it('shows the live planned duration in the edit form when slots carry time', async () => {
    exercisesStore.set([exercise('e1', 'Plank')])
    workoutsStore.set([
      {
        id: 'w1',
        name: 'Core',
        slots: [{ exerciseId: 'e1', sets: 2, seconds: 30, restSeconds: 30 }],
        weekdays: [],
      },
    ])

    const { wrapper } = await mountAt('/workouts/w1')
    await wrapper.find('button[aria-label="Редактирование"]').trigger('click')

    expect(wrapper.find('.field-planned').text()).toBe('~2 минуты')

    await wrapper.find('.slot-sets').setValue('3')
    await flushPromises()
    expect(wrapper.find('.field-planned').text()).toBe('~3 минуты')
  })

  it('hides the live planned duration in the edit form for reps-only slots', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }], weekdays: [] },
    ])

    const { wrapper } = await mountAt('/workouts/w1')
    await wrapper.find('button[aria-label="Редактирование"]').trigger('click')

    expect(wrapper.find('.field-planned').exists()).toBe(false)
  })

  it('kebab menu duplicates the workout into a new one with a copied name', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      {
        id: 'w1',
        name: 'Strength',
        slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }],
        weekdays: [0],
        pinned: true,
      },
    ])

    const { wrapper, router } = await mountAt('/workouts/w1')

    await wrapper.find('button[aria-label="Дополнительно"]').trigger('click')
    await flushPromises()

    const item = wrapper.findAll('.menu-item').find((node) => node.text() === 'Дублировать')!
    expect(item).toBeDefined()
    await item.trigger('click')

    await vi.waitFor(() => expect(workoutsStore.get().length).toBe(2))
    const [copy] = workoutsStore.get().filter((w) => w.id !== 'w1')
    expect(copy).toMatchObject({ name: 'Strength (копия)', weekdays: [0] })

    expect(copy.pinned).toBeUndefined()
    expect(copy.slots).toEqual([{ exerciseId: 'e1', sets: 3, reps: 12 }])
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(`/workouts/${copy.id}`))
    await vi.waitFor(() => expect(wrapper.find('h1').text()).toBe('Strength (копия)'))

    expect(workoutsStore.get().some((w) => w.id === 'w1')).toBe(true)
  })

  it('kebab menu pins the workout without leaving the page', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      { id: 'w1', name: 'Strength', slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }], weekdays: [] },
    ])

    const { wrapper, router } = await mountAt('/workouts/w1')

    await wrapper.find('button[aria-label="Дополнительно"]').trigger('click')
    await flushPromises()
    const item = wrapper.findAll('.menu-item').find((node) => node.text() === 'Закрепить')!
    await item.trigger('click')

    await vi.waitFor(() => expect(workoutsStore.get()[0]?.pinned).toBe(true))
    expect(router.currentRoute.value.path).toBe('/workouts/w1')
  })

  it('kebab menu unpins a pinned workout', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      {
        id: 'w1',
        name: 'Strength',
        slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }],
        weekdays: [],
        pinned: true,
      },
    ])

    const { wrapper, router } = await mountAt('/workouts/w1')

    await wrapper.find('button[aria-label="Дополнительно"]').trigger('click')
    await flushPromises()
    const item = wrapper.findAll('.menu-item').find((node) => node.text() === 'Открепить')!
    await item.trigger('click')

    await vi.waitFor(() => expect(workoutsStore.get()[0]?.pinned).toBe(false))
    expect(router.currentRoute.value.path).toBe('/workouts/w1')
  })

  it('marks a pinned workout with a star in the view-mode title', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])
    workoutsStore.set([
      {
        id: 'w1',
        name: 'Strength',
        slots: [{ exerciseId: 'e1', sets: 3, reps: 12 }],
        weekdays: [],
        pinned: true,
      },
    ])

    const { wrapper } = await mountAt('/workouts/w1')

    expect(wrapper.find('.page-title-row h1').text()).toBe('Strength ★')
  })
})
