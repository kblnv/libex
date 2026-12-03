import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { bootFailed, swUpdateReady } from './store'
import App from './App.vue'
import { routes } from './router'

describe('App', () => {
  afterEach(() => {
    bootFailed.set(false)
    swUpdateReady.set(false)
  })

  it('renders the four tab links with icons', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/')
    await router.isReady()

    const wrapper = mount(App, { global: { plugins: [router] } })

    const tabs = wrapper.findAll('.tab-bar a')
    expect(tabs.map((tab) => tab.text())).toEqual([
      'Главная',
      'Тренировки',
      'Упражнения',
      'Настройки',
    ])
    expect(tabs.every((tab) => tab.find('svg').exists())).toBe(true)
  })

  it('marks the active tab with aria-current, including nested routes', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/workouts/abc/run')
    await router.isReady()

    const wrapper = mount(App, { global: { plugins: [router] } })

    const tabs = wrapper.findAll('.tab-bar a')
    expect(tabs.map((tab) => tab.attributes('aria-current'))).toEqual([
      undefined,
      'page',
      undefined,
      undefined,
    ])
  })

  it('shows a storage error screen instead of the app when boot failed', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload: reload })
    bootFailed.set(true)

    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/')
    await router.isReady()

    const wrapper = mount(App, { global: { plugins: [router] } })

    expect(wrapper.find('.tab-bar').exists()).toBe(false)
    expect(wrapper.text()).toContain('Хранилище недоступно')
    await wrapper.find('button').trigger('click')
    expect(reload).toHaveBeenCalledTimes(1)

    vi.unstubAllGlobals()
  })

  it('shows the app update banner with an install button', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })

    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/')
    await router.isReady()

    swUpdateReady.set(true)
    const wrapper = mount(App, { global: { plugins: [router] } })

    expect(wrapper.find('.update-banner').exists()).toBe(true)
    expect(wrapper.text()).toContain('Доступна новая версия приложения')

    await wrapper.find('.update-banner-apply').trigger('click')
    expect(reload).toHaveBeenCalledTimes(1)

    expect(wrapper.find('.update-banner').exists()).toBe(false)

    vi.unstubAllGlobals()
  })
})
