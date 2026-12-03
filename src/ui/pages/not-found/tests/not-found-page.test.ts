import 'fake-indexeddb/auto'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/ui/App.vue'
import { db } from '@/infra'
import NotFoundPage from '@/ui/pages/not-found/index.vue'
import { router, routes } from '@/ui/router'

enableAutoUnmount(afterEach)

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('NotFoundPage', () => {
  it('routes any unknown path to the not-found page', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })

    const load = router.resolve('/no-such-page').matched[0]?.components?.default as () => Promise<{ default: unknown }>
    const loadNested = router.resolve('/workouts/w1/typo').matched[0]?.components?.default as () => Promise<{ default: unknown }>
    expect((await load()).default).toBe(NotFoundPage)
    expect((await loadNested()).default).toBe(NotFoundPage)
  })

  it('shows the message and a link home', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/no-such-page')
    await router.isReady()
    const wrapper = mount(App, { global: { plugins: [router] } })

    expect(wrapper.text()).toContain('Страница не найдена')
    expect(wrapper.find('.button-primary').attributes('href')).toBe('/')
  })

  it('sets the document title for a section route', async () => {
    await router.push('/workouts')
    await router.isReady()

    expect(document.title).toBe('Тренировки')
  })

  it('sets the document title on the not-found route', async () => {
    await router.push('/no-such-page')
    await router.isReady()

    expect(document.title).toBe('Страница не найдена')
  })

  it('renders the page title as a heading', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/no-such-page')
    await router.isReady()
    const wrapper = mount(App, { global: { plugins: [router] } })

    expect(wrapper.find('.page-title-row h1').text()).toBe('Страница не найдена')
  })
})
