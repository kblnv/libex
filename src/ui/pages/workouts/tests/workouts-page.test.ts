import 'fake-indexeddb/auto'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/ui/App.vue'
import { db } from '@/infra'
import { exercisesStore, executionsStore, workoutsStore } from '@/ui/store'
import type { Workout } from '@/domain/workouts'
import { routes } from '@/ui/router'

enableAutoUnmount(afterEach)

const workout = (id: string, slots: Workout['slots'], weekdays: number[] = []): Workout => ({
  id,
  name: `w-${id}`,
  slots,
  weekdays,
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
  workoutsStore.set([])
})

describe('WorkoutsPage', () => {
  it('shows the name, exercise count and weekdays', async () => {
    workoutsStore.set([
      workout(
        'w1',
        [
          { exerciseId: 'e1', sets: 3, reps: 10 },
          { exerciseId: 'e2', sets: 1, seconds: 60 },
        ],
        [0, 2],
      ),
      workout('w2', []),
    ])

    const { wrapper } = await mountAt('/workouts')

    const names = wrapper.findAll('.workout-name').map((node) => node.text())
    expect(names).toEqual(['w-w1', 'w-w2'])
    const meta = wrapper.findAll('.workout-meta').map((node) => node.text())
    expect(meta).toEqual(['2 упражнения · ~1 минута · Пн, Ср', '0 упражнений · Без расписания'])
  })

  it('has no Start button on list rows', async () => {
    workoutsStore.set([workout('w1', [], [])])

    const { wrapper } = await mountAt('/workouts')

    expect(wrapper.find('.workout-run').exists()).toBe(false)
  })

  it('keeps the header plus icon on the empty state and shows the Add action inside it', async () => {
    const { wrapper } = await mountAt('/workouts')

    expect(wrapper.text()).toContain('Пока нет тренировок')

    expect(wrapper.find('.page-actions a[aria-label="Добавить"]').exists()).toBe(true)
    const addLinks = wrapper.findAll('a').filter((link) => link.text() === 'Добавить')
    expect(addLinks.length).toBeGreaterThan(0)
  })

  it('shows the header plus icon when workouts exist', async () => {
    workoutsStore.set([workout('w1', [])])

    const { wrapper } = await mountAt('/workouts')

    const plus = wrapper.find('.page-actions a[aria-label="Добавить"]')
    expect(plus.exists()).toBe(true)
    expect(plus.attributes('href')).toBe('/workouts/new')
  })

  it('filters workouts by name case-insensitively', async () => {
    workoutsStore.set([workout('w1', []), workout('w2', [])])

    const { wrapper } = await mountAt('/workouts')

    await wrapper.find('.search-input').setValue('W-W2')

    expect(wrapper.findAll('.workout-name').map((node) => node.text())).toEqual(['w-w2'])
  })

  it('filters workouts by names of exercises in their slots', async () => {
    workoutsStore.set([workout('w1', [{ exerciseId: 'e1', sets: 3, reps: 10 }]), workout('w2', [])])
    exercisesStore.set([{ id: 'e1', name: 'Plank', description: '' }])

    const { wrapper } = await mountAt('/workouts')

    await wrapper.find('.search-input').setValue('plank')

    expect(wrapper.findAll('.workout-name').map((node) => node.text())).toEqual(['w-w1'])
  })

  it('sorts scheduled workouts first and unscheduled after, by name inside groups', async () => {
    workoutsStore.set([
      workout('w1', [], []),
      workout('w2', [], [1]),
      workout('w3', [], []),
      workout('w4', [], [0, 4]),
    ])

    const { wrapper } = await mountAt('/workouts')

    expect(wrapper.findAll('.workout-name').map((node) => node.text())).toEqual([
      'w-w2',
      'w-w4',
      'w-w1',
      'w-w3',
    ])
  })

  it('sorts pinned workouts above everything else and marks them', async () => {
    workoutsStore.set([
      workout('w1', [], [1]),
      { ...workout('w2', [], []), pinned: true },
      workout('w3', [], [0, 4]),
    ])

    const { wrapper } = await mountAt('/workouts')

    expect(wrapper.findAll('.workout-name').map((node) => node.text())).toEqual([
      'w-w2 ★',
      'w-w1',
      'w-w3',
    ])
    expect(wrapper.find('.workout-pin').exists()).toBe(true)
  })

  it('shows the nothing-found state for a non-matching query', async () => {
    workoutsStore.set([workout('w1', [])])

    const { wrapper } = await mountAt('/workouts')

    await wrapper.find('.search-input').setValue('ghost')

    expect(wrapper.findAll('.workout-name')).toHaveLength(0)
    expect(wrapper.text()).toContain('Ничего не найдено')
  })

  it('shows the last done date on cards with executions', async () => {
    workoutsStore.set([workout('w1', []), workout('w2', [])])
    executionsStore.set([
      { id: 'x1', workoutId: 'w1', workoutName: 'w-w1', date: '2026-12-01' },
      { id: 'x2', workoutId: 'w1', workoutName: 'w-w1', date: '2026-12-03' },
      { id: 'x3', workoutId: 'gone', workoutName: 'Old', date: '2026-11-30' },
    ])

    const { wrapper } = await mountAt('/workouts')

    const meta = wrapper.findAll('.workout-meta').map((node) => node.text())
    expect(meta[0]).toContain('последний раз 3 дек')
    expect(meta[1]).not.toContain('последний раз')
  })
})
