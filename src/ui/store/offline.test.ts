import { afterEach, describe, expect, test } from 'vitest'
import { listenForConnectivity, offline } from './offline'

afterEach(() => offline.set(false))

describe('offline store', () => {
  test('событие offline переключает атом в true', () => {
    offline.set(false)
    listenForConnectivity()
    window.dispatchEvent(new Event('offline'))
    expect(offline.get()).toBe(true)
  })

  test('событие online возвращает атом в false', () => {
    offline.set(true)
    listenForConnectivity()
    window.dispatchEvent(new Event('online'))
    expect(offline.get()).toBe(false)
  })
})
