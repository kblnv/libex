import 'fake-indexeddb/auto'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildZip, downloadExport } from '@/domain/data'
import { exercisesStore, loadAll } from '@/ui/store'
import DataSection from '@/ui/pages/settings/components/data-section.vue'

const importData = vi.hoisted(() => vi.fn())
const resetAll = vi.hoisted(() => vi.fn())

vi.mock('@/domain/data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/domain/data')>()
  return { ...actual, downloadExport: vi.fn(async () => {}) }
})
vi.mock('@/application/data', () => ({
  createDataUseCases: () => ({ importData, exportSnapshot: vi.fn(), resetAll }),
}))
vi.mock('@/ui/store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/ui/store')>()
  return { ...actual, loadAll: vi.fn(async () => {}) }
})

enableAutoUnmount(afterEach)

function selectFile(wrapper: VueWrapper, name: string, content: string | Uint8Array) {
  const input = wrapper.find('input[type="file"]')
  const file = new File([content as BlobPart], name, { type: 'application/zip' })
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  return input.trigger('change')
}

beforeEach(() => {
  vi.clearAllMocks()
  exercisesStore.set([])
})

describe('DataSection', () => {
  it('shows the browser storage usage from the estimate API', async () => {
    const estimate = vi.fn(async () => ({ usage: 2.5 * 1024 * 1024, quota: 1024 * 1024 * 1024 }))
    Object.defineProperty(navigator, 'storage', { value: { estimate }, configurable: true })
    const wrapper = mount(DataSection)
    await flushPromises()

    expect(wrapper.find('.data-usage').text()).toBe('Занято 2.5 МБ в хранилище браузера')
  })

  it('hides the storage usage line when the estimate API is unavailable', async () => {
    Object.defineProperty(navigator, 'storage', { value: undefined, configurable: true })
    const wrapper = mount(DataSection)
    await flushPromises()

    expect(wrapper.find('.data-usage').exists()).toBe(false)
  })

  it('exports the current state on the export button click', async () => {
    exercisesStore.set([{ id: 'e1', name: 'Squats', description: '' }])
    const wrapper = mount(DataSection)

    await wrapper.find('.data-export').trigger('click')
    await flushPromises()

    expect(downloadExport).toHaveBeenCalledTimes(1)
    expect(vi.mocked(downloadExport).mock.calls[0]?.[0].exercises).toEqual([
      { id: 'e1', name: 'Squats', description: '' },
    ])
  })

  it('import of a broken file shows the error text without the dialog and does not reload data', async () => {
    const wrapper = mount(DataSection)

    await selectFile(wrapper, 'broken.zip', 'not a zip')
    await flushPromises()

    expect(wrapper.find('.dialog-content').exists()).toBe(false)
    expect(wrapper.find('.data-error').text()).toBe('не удалось прочитать файл: это не ZIP-архив')
    expect(importData).not.toHaveBeenCalled()
    expect(loadAll).not.toHaveBeenCalled()
    expect(wrapper.text()).not.toContain('Данные заменены')
  })

  it('import of a valid file shows the snapshot counts in the dialog and replaces data on confirm', async () => {
    vi.mocked(importData).mockResolvedValueOnce(undefined)
    const bytes = await buildZip({
      exercises: [
        { id: 'e1', name: 'Squats', description: '' },
        { id: 'e2', name: 'Plank', description: '' },
      ],
      workouts: [{ id: 'w1', name: 'Strength', slots: [], weekdays: [] }],
      assignments: [],
      executions: [
        { id: 'x1', workoutId: 'w1', workoutName: 'Strength', date: '2026-12-01' },
        { id: 'x2', workoutId: 'w1', workoutName: 'Strength', date: '2026-12-02' },
        { id: 'x3', workoutId: 'w1', workoutName: 'Strength', date: '2026-12-03' },
      ],
    })
    const wrapper = mount(DataSection)

    await selectFile(wrapper, 'backup.zip', bytes)
    await flushPromises()
    expect(importData).not.toHaveBeenCalled()
    expect(wrapper.find('.dialog-content').attributes('data-state')).toBe('open')
    expect(wrapper.find('.data-import-counts').text()).toBe(
      'В файле: 2 упражнения, 1 тренировка, 3 выполнения',
    )

    await wrapper.find('.dialog-content .button-danger').trigger('click')
    await flushPromises()

    expect(importData).toHaveBeenCalledTimes(1)
    expect(vi.mocked(importData).mock.calls[0]?.[0]).toBeInstanceOf(Uint8Array)
    expect(loadAll).toHaveBeenCalledTimes(1)
    expect(wrapper.find('.data-error').exists()).toBe(false)
  })

  it('closing the import dialog without confirming does not replace data', async () => {
    const bytes = await buildZip({
      exercises: [{ id: 'e1', name: 'Squats', description: '' }],
      workouts: [],
      assignments: [],
      executions: [],
    })
    const wrapper = mount(DataSection)

    await selectFile(wrapper, 'backup.zip', bytes)
    await flushPromises()
    await wrapper.find('.dialog-content .button-secondary').trigger('click')
    await flushPromises()

    expect(importData).not.toHaveBeenCalled()
    expect(loadAll).not.toHaveBeenCalled()
  })

  it('reset clears all stores after confirmation', async () => {
    resetAll.mockResolvedValueOnce(undefined)
    exercisesStore.set([{ id: 'e1', name: 'Squats', description: '' }])
    const wrapper = mount(DataSection)

    await wrapper.find('.data-reset').trigger('click')
    await flushPromises()
    expect(wrapper.find('.dialog-content').attributes('data-state')).toBe('open')

    await wrapper.find('.dialog-content .button-danger').trigger('click')
    await flushPromises()

    expect(resetAll).toHaveBeenCalledTimes(1)
    expect(exercisesStore.get()).toEqual([])
    expect(wrapper.text()).toContain('Данные удалены')
  })
})
