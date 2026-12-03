import 'fake-indexeddb/auto'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/ui/App.vue'
import { db } from '@/infra'
import { assignmentsStore, executionsStore, workoutsStore } from '@/ui/store'
import type { Assignment } from '@/domain/schedule'
import type { Execution } from '@/domain/log'
import type { Workout } from '@/domain/workouts'
import HomePage from '@/ui/pages/home/index.vue'
import { routes } from '@/ui/router'

enableAutoUnmount(afterEach)

const workout = (id: string, name: string, weekdays: number[]): Workout => ({
  id,
  name,
  slots: [],
  weekdays,
})

const execution = (
  id: string,
  workoutId: string,
  workoutName: string,
  date: string,
  durationSeconds?: number,
): Execution => ({
  id,
  workoutId,
  workoutName,
  date,
  ...(durationSeconds !== undefined ? { durationSeconds } : {}),
})

async function mountHome() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/')
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] } })
  return { wrapper, router }
}

function dayCells(wrapper: VueWrapper) {
  return wrapper.findAll('.timeline .day-cell')
}

beforeEach(async () => {
  await db.delete()
  await db.open()
  workoutsStore.set([])
  assignmentsStore.set([])
  executionsStore.set([])
  localStorage.removeItem('home-view')
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-03T10:00:00'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('HomePage', () => {
  it('routes / to the home page', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })

    const load = router.resolve('/').matched[0]?.components?.default as () => Promise<{ default: unknown }>
    expect((await load()).default).toBe(HomePage)
  })

  it('timeline shows exactly the 7 days of the current week starting Monday', async () => {
    const { wrapper } = await mountHome()

    const cells = dayCells(wrapper)
    expect(cells).toHaveLength(7)
    expect(cells.map((cell) => cell.find('.day-dow').text())).toEqual([
      'Пн',
      'Вт',
      'Ср',
      'Чт',
      'Пт',
      'Сб',
      'Вс',
    ])
    expect(cells.map((cell) => cell.find('.day-date').text())).toEqual([
      '30.11',
      '01.12',
      '02.12',
      '03.12',
      '04.12',
      '05.12',
      '06.12',
    ])
  })

  it('today is selected by default', async () => {
    const { wrapper } = await mountHome()

    const pressed = dayCells(wrapper).map((cell) => cell.attributes('aria-pressed'))
    expect(pressed).toEqual(['false', 'false', 'false', 'true', 'false', 'false', 'false'])
  })

  it('announces calendar cells with the full date and workout status', async () => {
    workoutsStore.set([workout('w1', 'Strength', [4])]) // пятница — запланирована
    executionsStore.set([execution('e1', 'w1', 'Strength', '2026-12-03')]) // четверг — сегодня
    const { wrapper } = await mountHome()

    const cells = dayCells(wrapper)

    expect(cells[0]!.attributes('aria-label')).toBe('ПН 30.11, понедельник, 30 ноября')
    expect(cells[3]!.attributes('aria-label')).toBe(
      'ЧТ 03.12, четверг, 03 декабря, есть выполненная тренировка',
    )
    expect(cells[4]!.attributes('aria-label')).toBe(
      'ПТ 04.12, пятница, 04 декабря, запланирована тренировка',
    )
  })

  it('clicking a day selects it and shows its workouts with statuses', async () => {
    workoutsStore.set([workout('w1', 'Strength', [4])])
    const { wrapper } = await mountHome()

    await dayCells(wrapper)[4]!.trigger('click')

    const names = wrapper.findAll('.day-workout-name').map((node) => node.text())
    expect(names).toEqual(['Strength'])
    expect(wrapper.find('.day-status').attributes('aria-label')).toBe('запланирована')
  })

  it('shows the planned duration next to a scheduled workout with timed slots', async () => {
    const timed: Workout = { ...workout('w1', 'Plank', [4]), slots: [{ exerciseId: 'e1', sets: 3, seconds: 20 }] }
    const untimed: Workout = { ...workout('w2', 'Strength', [4]), slots: [{ exerciseId: 'e2', sets: 3, reps: 10 }] }
    workoutsStore.set([timed, untimed])
    const { wrapper } = await mountHome()

    await dayCells(wrapper)[4]!.trigger('click')

    const planned = wrapper.findAll('.day-planned').map((node) => node.text())
    expect(planned).toEqual(['~1 минута'])
  })

  it('does not show a journal-only execution in the day list', async () => {
    executionsStore.set([execution('e1', 'w1', 'Strength', '2026-12-03', 2700)])
    const { wrapper } = await mountHome()

    expect(wrapper.find('.day-workout').exists()).toBe(false)
    expect(wrapper.find('.day-execution').exists()).toBe(false)
    expect(wrapper.find('.day-empty').exists()).toBe(true)
  })

  it('shows an out-of-schedule executed workout only as a done dot, not a day row', async () => {
    workoutsStore.set([workout('w1', 'Strength', [])])
    executionsStore.set([execution('e1', 'w1', 'Strength', '2026-12-03', 1800)])
    const { wrapper } = await mountHome()

    expect(wrapper.find('.day-workout').exists()).toBe(false)
    expect(wrapper.find('.day-empty').exists()).toBe(true)
    expect(wrapper.findAll('.day-dot')).toHaveLength(1) // журнал помечает день точкой
  })

  it('does not duplicate a scheduled workout that was executed, into the execution list', async () => {
    workoutsStore.set([workout('w1', 'Strength', [3])]) // четверг — сегодня
    executionsStore.set([execution('e1', 'w1', 'Strength', '2026-12-03')])
    const { wrapper } = await mountHome()

    expect(wrapper.findAll('.day-workout-name').map((node) => node.text())).toEqual(['Strength'])
    expect(wrapper.find('.day-execution').exists()).toBe(false)
  })

  it('marks the completed day with a dot on the timeline', async () => {
    executionsStore.set([execution('e1', 'w1', 'Strength', '2026-12-01')])
    const { wrapper } = await mountHome()

    const dots = wrapper.findAll('.day-dot')
    expect(dots).toHaveLength(1)
    expect(dots[0]!.element.closest('li')).toBe(wrapper.findAll('.timeline li')[1]!.element)
  })

  it('shows both marks on a day that is done and scheduled, in week and month views', async () => {
    workoutsStore.set([workout('w1', 'Strength', [3])]) // четверг — сегодня
    executionsStore.set([execution('e1', 'w1', 'Strength', '2026-12-03')])
    const { wrapper } = await mountHome()

    const thursday = wrapper.findAll('.timeline li')[3]!
    expect(thursday.findAll('.day-dot')).toHaveLength(1)
    expect(thursday.findAll('.month-dot-planned')).toHaveLength(1)

    await wrapper.find('.view-toggle').trigger('click')
    const cells = wrapper.findAll('.month-cell')

    expect(cells[2]!.findAll('.day-dot')).toHaveLength(1)
    expect(cells[2]!.findAll('.month-dot-planned')).toHaveLength(1)
  })

  it('marks the scheduled day with a planned dot on the timeline', async () => {

    workoutsStore.set([workout('w1', 'Strength', [])])
    assignmentsStore.set([{ id: 'a1', workoutId: 'w1', date: '2026-12-04' } as Assignment])
    const { wrapper } = await mountHome()

    const cells = dayCells(wrapper)
    expect(cells[3].find('.month-dot-planned').exists()).toBe(false)
    expect(cells[4].find('.month-dot-planned').exists()).toBe(true)
    expect(wrapper.findAll('.day-dot')).toHaveLength(0)
  })

  it('marks today in the week timeline', async () => {
    const { wrapper } = await mountHome()

    const todayCell = wrapper.find('li.day-cell-today')
    expect(todayCell.exists()).toBe(true)

    expect(todayCell.element).toBe(wrapper.findAll('.timeline li')[3]!.element)

    expect(todayCell.classes()).toContain('day-cell-selected')
  })

  it('keeps the today mark after switching the week and back', async () => {
    const { wrapper } = await mountHome()

    await wrapper.find('button[aria-label="Предыдущая неделя"]').trigger('click')
    expect(wrapper.find('li.day-cell-today').exists()).toBe(false)

    await wrapper.find('button[aria-label="Следующая неделя"]').trigger('click')
    expect(wrapper.find('li.day-cell-today').exists()).toBe(true)
  })

  it('does not show executions of deleted workouts in the timeline day list', async () => {
    executionsStore.set([execution('e1', 'gone', 'Old workout', '2026-12-03')])
    const { wrapper } = await mountHome()

    expect(wrapper.text()).not.toContain('Old workout')
    expect(wrapper.find('.day-empty').exists()).toBe(true)
  })

  it('shows the placeholder for an empty selected day', async () => {
    const { wrapper } = await mountHome()

    expect(wrapper.text()).toContain('На этот день тренировок нет')
  })

  it('keeps the plain empty state on past days even with a last workout', async () => {
    workoutsStore.set([workout('w1', 'Strength', [])])
    executionsStore.set([execution('e1', 'w1', 'Strength', '2026-12-01', 1800)])
    const { wrapper } = await mountHome()

    await dayCells(wrapper)[0]!.trigger('click')

    expect(wrapper.find('.day-repeat').exists()).toBe(false)
    expect(wrapper.text()).toContain('На этот день тренировок нет')
  })

  it('has no "Show more" — only the current week is shown', async () => {
    const { wrapper } = await mountHome()

    expect(wrapper.find('.load-more').exists()).toBe(false)
    expect(wrapper.findAll('.timeline li')).toHaveLength(7)
  })

  it('navigates to the previous week and shows its scheduled workouts with statuses', async () => {
    workoutsStore.set([workout('w1', 'Strength', [3])])
    executionsStore.set([execution('e1', 'w1', 'Strength', '2026-11-26', 1800)])
    const { wrapper } = await mountHome()

    await wrapper.find('button[aria-label="Предыдущая неделя"]').trigger('click')

    const cells = dayCells(wrapper)
    expect(cells.map((cell) => cell.find('.day-date').text())[0]).toBe('23.11')

    expect(wrapper.find('.day-workout-done .day-workout-name').text()).toBe('Strength')
    expect(wrapper.find('.day-execution').exists()).toBe(false)
    expect(wrapper.find('.week-label').text()).toBe('23 нояб. – 29 нояб.')
  })

  it('disables next-week navigation on the current week and returns back', async () => {
    const { wrapper } = await mountHome()

    const next = () => wrapper.find('button[aria-label="Следующая неделя"]')
    expect((next().element as HTMLButtonElement).disabled).toBe(true)

    await wrapper.find('button[aria-label="Предыдущая неделя"]').trigger('click')
    expect((next().element as HTMLButtonElement).disabled).toBe(false)

    await next().trigger('click')
    expect((next().element as HTMLButtonElement).disabled).toBe(true)
    expect(wrapper.find('.week-label').text()).toBe('30 нояб. – 6 дек.')
  })

  it('shows the viewed week count and the current streak', async () => {
    executionsStore.set([
      execution('e1', 'w1', 'Strength', '2026-11-26', 1800),
      execution('e2', 'w1', 'Strength', '2026-12-03', 1800),
      execution('e3', 'w1', 'Strength', '2026-12-02', 1800),
    ])
    const { wrapper } = await mountHome()

    expect(wrapper.find('.week-stats').text()).toContain('2 тренировки за неделю')
    expect(wrapper.find('.week-stats').text()).toContain('60 минут за неделю')
    expect(wrapper.find('.week-streak').text()).toBe('серия 2 дня')

    await wrapper.find('button[aria-label="Предыдущая неделя"]').trigger('click')
    expect(wrapper.find('.week-stats').text()).toContain('1 тренировка за неделю')
    expect(wrapper.find('.week-stats').text()).toContain('30 минут за неделю')
    expect(wrapper.find('.week-streak').exists()).toBe(false)
  })

  it('hides the streak when it is zero', async () => {
    executionsStore.set([execution('e1', 'w1', 'Strength', '2026-12-01')])
    const { wrapper } = await mountHome()

    expect(wrapper.find('.week-stats').text()).toContain('1 тренировка за неделю')
    expect(wrapper.find('.week-streak').exists()).toBe(false)
  })

  it('marks a scheduled workout done from the calendar and records it on that day', async () => {
    workoutsStore.set([workout('w1', 'Strength', [3])])
    const { wrapper } = await mountHome()

    await dayCells(wrapper)[3]!.trigger('click')
    expect(wrapper.find('.day-mark').exists()).toBe(true)

    await wrapper.find('.day-mark').trigger('click')
    await vi.waitFor(() => expect(executionsStore.get()).toHaveLength(1))
    expect(executionsStore.get()[0]).toMatchObject({ workoutId: 'w1', date: '2026-12-03' })

    await vi.waitFor(() => expect(wrapper.find('.day-mark').exists()).toBe(false))
    expect(wrapper.find('.day-workout').classes()).toContain('day-workout-done')
    expect(wrapper.find('.day-unmark').exists()).toBe(true)
  })

  it('marks a missed past workout from a previous week on that day', async () => {
    workoutsStore.set([workout('w1', 'Strength', [3])])
    const { wrapper } = await mountHome()

    await wrapper.find('button[aria-label="Предыдущая неделя"]').trigger('click')
    await dayCells(wrapper)[3]!.trigger('click')
    await wrapper.find('.day-mark').trigger('click')

    await vi.waitFor(() => expect(executionsStore.get()).toHaveLength(1))
    expect(executionsStore.get()[0]).toMatchObject({ workoutId: 'w1', date: '2026-11-26' })
  })

  it('has no mark button on future days', async () => {
    workoutsStore.set([workout('w1', 'Strength', [4])])
    const { wrapper } = await mountHome()

    await dayCells(wrapper)[4]!.trigger('click')

    expect(wrapper.find('.day-mark').exists()).toBe(false)
    expect(wrapper.find('.day-status').attributes('aria-label')).toBe('запланирована')
  })

  it('navigates to the workout from the day list by its name link', async () => {
    workoutsStore.set([workout('w1', 'Strength', [3])])
    const { wrapper, router } = await mountHome()

    await dayCells(wrapper)[3]!.trigger('click')

    await wrapper.find('.day-workout-name').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/workouts/w1'))
  })

  it('has no start button in the day list — starting goes through the workout page', async () => {
    workoutsStore.set([workout('w1', 'Strength', [3, 4])])
    const { wrapper, router } = await mountHome()

    await dayCells(wrapper)[3]!.trigger('click')
    expect(wrapper.find('.day-start').exists()).toBe(false)

    await dayCells(wrapper)[4]!.trigger('click')
    expect(wrapper.find('.day-start').exists()).toBe(false)

    await wrapper.find('.day-workout-name').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/workouts/w1'))
  })

  it('removes a mistaken execution with the unmark button after confirmation', async () => {
    workoutsStore.set([workout('w1', 'Strength', [3])])
    executionsStore.set([execution('e1', 'w1', 'Strength', '2026-12-03', 1800)])
    const { wrapper } = await mountHome()

    expect(wrapper.find('.day-unmark').exists()).toBe(true)

    await wrapper.find('.day-unmark').trigger('click')

    expect(executionsStore.get()).toHaveLength(1)
    expect(wrapper.find('.dialog-content').attributes('data-state')).toBe('open')

    await wrapper.find('.dialog-content .button-danger').trigger('click')
    await vi.waitFor(() => expect(executionsStore.get()).toEqual([]))
    await vi.waitFor(() => expect(wrapper.find('.day-mark').exists()).toBe(true))
  })

  it('cancelling the unmark dialog keeps the execution', async () => {
    workoutsStore.set([workout('w1', 'Strength', [3])])
    executionsStore.set([execution('e1', 'w1', 'Strength', '2026-12-03', 1800)])
    const { wrapper } = await mountHome()

    await wrapper.find('.day-unmark').trigger('click')
    await wrapper.find('.dialog-content .button-secondary').trigger('click')

    await vi.waitFor(() => expect(wrapper.find('.dialog-content').exists()).toBe(false))
    expect(executionsStore.get()).toHaveLength(1)
  })

  it('a marked workout shows the mark button again after unmarking', async () => {
    workoutsStore.set([workout('w1', 'Strength', [3])])
    const { wrapper } = await mountHome()

    await dayCells(wrapper)[3]!.trigger('click')
    await wrapper.find('.day-mark').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('.day-unmark').exists()).toBe(true))

    await wrapper.find('.day-unmark').trigger('click')
    await wrapper.find('.dialog-content .button-danger').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('.day-mark').exists()).toBe(true))
    expect(executionsStore.get()).toEqual([])
  })

  it('hides the "planned" status on past days', async () => {
    workoutsStore.set([workout('w1', 'Strength', [3])])
    executionsStore.set([])
    const { wrapper } = await mountHome()

    await dayCells(wrapper)[3]!.trigger('click')
    expect(wrapper.find('.day-mark').exists()).toBe(true)
    expect(wrapper.find('.day-status').exists()).toBe(false)

    await wrapper.find('button[aria-label="Предыдущая неделя"]').trigger('click')
    await dayCells(wrapper)[3]!.trigger('click')
    expect(wrapper.find('.day-status').exists()).toBe(false)
    expect(wrapper.find('.day-mark').exists()).toBe(true)
  })

  it('month calendar shows the December grid with dots and opens the day below', async () => {
    workoutsStore.set([workout('w1', 'Strength', [])])
    executionsStore.set([
      execution('x1', 'w1', 'Strength', '2026-12-01', 600),
      execution('x2', 'w1', 'Strength', '2026-11-30', 600),
    ])
    const { wrapper } = await mountHome()

    await wrapper.find('.view-toggle').trigger('click')

    expect(wrapper.find('.week-label').text()).toBe('Декабрь 2026 г.')
    expect(wrapper.findAll('.month-pad')).toHaveLength(4)
    expect(wrapper.findAll('.month-cell')).toHaveLength(31)
    expect(wrapper.findAll('.month-head span')).toHaveLength(7)

    const cells = wrapper.findAll('.month-cell')

    expect(wrapper.findAll('.month-pad').filter((n) => n.text() === '30')).toHaveLength(1)
    expect(cells[0].find('.day-dot').exists()).toBe(true)

    workoutsStore.set([workout('w1', 'Strength', [2])])
    await wrapper.find('.view-toggle').trigger('click')
    await wrapper.find('.view-toggle').trigger('click')
    await flushPromises()
    const fresh = wrapper.findAll('.month-cell')
    expect(fresh[1].find('.month-dot-planned').exists()).toBe(true)

    await fresh[0].trigger('click')
    expect(wrapper.find('.day-title').text()).toContain('1 декабря')
  })

  it('month view shows month totals instead of week totals', async () => {
    executionsStore.set([
      execution('x1', 'w1', 'Strength', '2026-12-01', 600),
      execution('x2', 'w1', 'Strength', '2026-12-02', 1800),
      execution('x3', 'w1', 'Strength', '2026-11-20', 600),
    ])
    const { wrapper } = await mountHome()

    await wrapper.find('.view-toggle').trigger('click')

    expect(wrapper.find('.week-stats').text()).toContain('2 тренировки за месяц')
    expect(wrapper.find('.week-stats').text()).toContain('40 минут за месяц')
    expect(wrapper.find('.week-stats').text()).not.toContain('за неделю')
  })

  it('month navigation is blocked in the future and works into the past', async () => {
    const { wrapper } = await mountHome()
    await wrapper.find('.view-toggle').trigger('click')

    const buttons = wrapper.findAll('.week-nav button')
    expect(buttons[1]!.attributes('disabled')).toBeDefined()

    await buttons[0].trigger('click')
    expect(wrapper.find('.week-label').text()).toBe('Ноябрь 2026 г.')
    expect(buttons[1]!.attributes('disabled')).toBeUndefined()
  })

  it('remembers the chosen view across page loads', async () => {
    localStorage.setItem('home-view', 'month')
    try {
      const first = await mountHome()
      const monthView = first.wrapper.find('.month-view')
      expect(monthView.exists()).toBe(true)

      expect(monthView.attributes('role')).toBe('group')
      expect(monthView.attributes('aria-label')).toBe('Календарь месяца')

      await first.wrapper.find('.view-toggle').trigger('click')
      expect(localStorage.getItem('home-view')).toBe('week')
      first.wrapper.unmount()

      const second = await mountHome()
      expect(second.wrapper.find('.timeline').exists()).toBe(true)
      expect(second.wrapper.find('.month-view').exists()).toBe(false)
    } finally {
      localStorage.removeItem('home-view')
    }
  })

  it('offers a shortcut back to today after browsing the past', async () => {
    const { wrapper } = await mountHome()
    expect(wrapper.find('.today-jump').exists()).toBe(false)

    await wrapper.find('button[aria-label="Предыдущая неделя"]').trigger('click')
    expect(wrapper.find('.today-jump').exists()).toBe(true)
    await wrapper.find('.today-jump').trigger('click')
    expect(wrapper.find('.week-label').text()).toBe('30 нояб. – 6 дек.')
    expect(wrapper.find('.today-jump').exists()).toBe(false)

    await wrapper.find('.view-toggle').trigger('click')
    await wrapper.findAll('.week-nav button')[0].trigger('click')
    expect(wrapper.find('.week-label').text()).toBe('Ноябрь 2026 г.')
    await wrapper.find('.today-jump').trigger('click')
    expect(wrapper.find('.week-label').text()).toBe('Декабрь 2026 г.')
  })

  it('month view shows a dot legend', async () => {
    const { wrapper } = await mountHome()

    await wrapper.find('.view-toggle').trigger('click')

    const legend = wrapper.find('.month-legend').text()
    expect(legend).toContain('выполнено')
    expect(legend).toContain('запланирована')
  })
})
