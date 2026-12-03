import 'fake-indexeddb/auto'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/ui/App.vue'
import { db } from '@/infra'
import { exercisesStore, executionsStore, workoutsStore } from '@/ui/store'
import type { Exercise } from '@/domain/exercises'
import type { Execution } from '@/domain/log'
import type { Workout } from '@/domain/workouts'
import { routes } from '@/ui/router'

enableAutoUnmount(afterEach)

const exercise = (id: string, name: string, description = ''): Exercise => ({
  id,
  name,
  description,
})

const exerciseWithVideo = (id: string, name: string): Exercise => ({
  id,
  name,
  description: '',
  videoLink: 'https://example.com/video',
})

async function mountAt(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] } })
  return { wrapper, router }
}

beforeEach(async () => {
  await db.delete()
  await db.open()
  exercisesStore.set([])
  workoutsStore.set([])
  executionsStore.set([])
})

describe('ExercisesPage', () => {
  it('falls back to the letter placeholder when a linked photo fails to load', async () => {
    const linked = { ...exercise('e1', 'Squats'), photoLink: 'https://gone.test/squats.jpg' }
    exercisesStore.set([linked])
    const { wrapper } = await mountAt('/exercises')

    expect(wrapper.find('.exercise-photo').element.tagName).toBe('IMG')

    await wrapper.find('.exercise-photo').trigger('error')

    const fallback = wrapper.find('.exercise-photo-empty')
    expect(fallback.exists()).toBe(true)
    expect(fallback.text()).toBe('S')
  })

  it('renders exercise names and descriptions from the store', async () => {
    exercisesStore.set([
      exercise('e1', 'Squats', 'Legs and glutes'),
      exercise('e2', 'Plank'),
    ])

    const { wrapper } = await mountAt('/exercises')

    const names = wrapper.findAll('.exercise-name').map((node) => node.text())
    expect(names).toEqual(['Plank', 'Squats'])
    expect(wrapper.text()).toContain('Legs and glutes')
  })

  it('sorts the library alphabetically regardless of creation order', async () => {
    exercisesStore.set([exercise('e1', 'push-ups'), exercise('e2', 'Abs'), exercise('e3', 'планка')])

    const { wrapper } = await mountAt('/exercises')

    expect(wrapper.findAll('.exercise-name').map((node) => node.text())).toEqual([
      'Abs',
      'push-ups',
      'планка',
    ])
  })

  it('keeps the header plus icon on the empty state and shows the Add action inside it', async () => {
    const { wrapper } = await mountAt('/exercises')

    expect(wrapper.text()).toContain('Пока нет упражнений')

    expect(wrapper.find('.page-actions a[aria-label="Добавить"]').exists()).toBe(true)
    const addLinks = wrapper.findAll('a').filter((link) => link.text() === 'Добавить')
    expect(addLinks.length).toBeGreaterThan(0)
  })

  it('shows the header plus icon when exercises exist', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])

    const { wrapper } = await mountAt('/exercises')

    const plus = wrapper.find('.page-actions a[aria-label="Добавить"]')
    expect(plus.exists()).toBe(true)
    expect(plus.attributes('href')).toBe('/exercises/new')
  })

  it('filters exercises by name case-insensitively', async () => {
    exercisesStore.set([exercise('e1', 'Squats'), exercise('e2', 'Plank')])

    const { wrapper } = await mountAt('/exercises')

    await wrapper.find('.search-input').setValue('SQU')

    const names = wrapper.findAll('.exercise-name').map((node) => node.text())
    expect(names).toEqual(['Squats'])
  })

  it('filters exercises by description', async () => {
    exercisesStore.set([exercise('e1', 'Squats', 'Legs and glutes'), exercise('e2', 'Plank', 'Core')])

    const { wrapper } = await mountAt('/exercises')

    await wrapper.find('.search-input').setValue('core')

    expect(wrapper.findAll('.exercise-name').map((node) => node.text())).toEqual(['Plank'])
  })

  it('shows the nothing-found state for a non-matching query', async () => {
    exercisesStore.set([exercise('e1', 'Squats')])

    const { wrapper } = await mountAt('/exercises')

    await wrapper.find('.search-input').setValue('bench')

    expect(wrapper.findAll('.exercise-name')).toHaveLength(0)
    expect(wrapper.text()).toContain('Ничего не найдено')
  })

  it('shows the last done date only for exercised entries', async () => {
    exercisesStore.set([exercise('e1', 'Squats'), exercise('e2', 'Plank')])
    workoutsStore.set([
      { id: 'w1', name: 'Full body', slots: [{ exerciseId: 'e1', sets: 3 }], weekdays: [] } as unknown as Workout,
    ])
    executionsStore.set([
      { id: 'x1', workoutId: 'w1', workoutName: 'Full body', date: '2026-12-01' } as unknown as Execution,
    ])

    const { wrapper } = await mountAt('/exercises')

    const lasts = wrapper.findAll('.exercise-last').map((node) => node.text())
    expect(lasts).toEqual(['последний раз 1 дек.'])
  })

  it('marks exercises that have a video link', async () => {
    exercisesStore.set([exerciseWithVideo('e1', 'Squats'), exercise('e2', 'Plank')])

    const { wrapper } = await mountAt('/exercises')

    const names = wrapper.findAll('.exercise-name')
    expect(names[0].text()).toContain('Plank')
    expect(names[0].find('.exercise-video-mark').exists()).toBe(false)
    expect(names[1].text()).toContain('Squats')
    expect(names[1].find('.exercise-video-mark').exists()).toBe(true)
  })
})
