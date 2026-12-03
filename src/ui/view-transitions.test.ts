import { afterEach, describe, expect, it } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import { installViewTransitions, routes } from './router'

function stubViewTransition(): { calls: number; restore: () => void } {
  const original = document.startViewTransition
  const state = { calls: 0 }
  document.startViewTransition = ((cb: () => Promise<void>) => {
    state.calls++
    void cb()
    return { finished: Promise.resolve() } as unknown as ReturnType<typeof document.startViewTransition>
  }) as typeof document.startViewTransition
  return {
    get calls() {
      return state.calls
    },
    restore: () => {
      document.startViewTransition = original
    },
  }
}

afterEach(() => {

  Reflect.deleteProperty(document, 'startViewTransition')
})

describe('installViewTransitions', () => {
  it('wraps page navigation in a view transition when the API is available', async () => {
    const stub = stubViewTransition()
    const router = createRouter({ history: createMemoryHistory(), routes })
    installViewTransitions(router)
    await router.push('/workouts') // начальная загрузка — без перехода
    expect(stub.calls).toBe(0)
    await router.push('/exercises')
    expect(stub.calls).toBe(1)
    stub.restore()
  })

  it('navigates without the API', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    installViewTransitions(router)
    await router.push('/workouts')
    await router.push('/exercises')
    expect(router.currentRoute.value.name).toBe('exercises')
  })
})
