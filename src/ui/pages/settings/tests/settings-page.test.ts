import 'fake-indexeddb/auto'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/ui/App.vue'
import { db } from '@/infra'
import { executionsStore, installEvent, type InstallPromptEvent } from '@/ui/store'
import { buildZip } from '@/domain/data'
import { routes } from '@/ui/router'

enableAutoUnmount(afterEach)

async function mountSettings() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/settings')
  await router.isReady()
  return mount(App, { global: { plugins: [router] } })
}

beforeEach(async () => {
  vi.setSystemTime(new Date('2026-12-03T10:00:00'))
  await db.delete()
  await db.open()
  executionsStore.set([])
  installEvent.set(null)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('SettingsPage', () => {
  it('shows only the storage usage line in the data section', async () => {
    const wrapper = await mountSettings()

    expect(wrapper.find('.data-counts').exists()).toBe(false)
  })

  it('offers the PWA install only when the browser has sent beforeinstallprompt', async () => {
    const hidden = await mountSettings()
    expect(hidden.text()).not.toContain('Установить приложение')

    const prompt = vi.fn(async () => undefined)
    installEvent.set({ prompt } as unknown as InstallPromptEvent)
    const shown = await mountSettings()
    expect(shown.text()).toContain('Установить приложение')

    await shown.find('.install-button').trigger('click')
    await vi.waitFor(() => expect(prompt).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(installEvent.get()).toBeNull())
  })

  it('keeps the install offer hidden when the prompt was already used', async () => {
    installEvent.set(null)
    const wrapper = await mountSettings()

    expect(wrapper.find('.install-button').exists()).toBe(false)
  })

  it('asks for confirmation before importing a file', async () => {
    const wrapper = await mountSettings()

    const bytes = await buildZip({
      exercises: [{ id: 'e1', name: 'Squats', description: '' }],
      workouts: [],
      assignments: [],
      executions: [],
    })
    const input = wrapper.find('.data-import input[type="file"]').element as HTMLInputElement
    const file = new File([bytes as BlobPart], 'old.zip', { type: 'application/zip' })
    Object.defineProperty(input, 'files', { value: [file] })
    await wrapper.find('.data-import input[type="file"]').trigger('change')
    await vi.waitFor(() => expect(wrapper.text()).toContain('Заменить данные?'))
    expect(wrapper.text()).toContain('В файле: 1 упражнение, 0 тренировок, 0 выполнений')

    await wrapper.findAll('.dialog-content .button-secondary').pop()!.trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).not.toContain('Заменить данные?'))
  })
})
