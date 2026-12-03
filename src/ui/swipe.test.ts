import { describe, expect, it } from 'vitest'
import { swipeTarget } from './swipe'

describe('swipeTarget', () => {
  it('returns the next tab on a quick left swipe', () => {
    expect(swipeTarget('/', -80, 5, 200)).toBe('/workouts')
    expect(swipeTarget('/workouts', -80, 5, 200)).toBe('/exercises')
  })

  it('returns the previous tab on a quick right swipe', () => {
    expect(swipeTarget('/workouts', 80, 5, 200)).toBe('/')
  })

  it('returns null at the edges', () => {
    expect(swipeTarget('/', 80, 5, 200)).toBeNull()
    expect(swipeTarget('/settings', -80, 5, 200)).toBeNull()
  })

  it('ignores vertical movement, short swipes and slow drags', () => {
    expect(swipeTarget('/', -80, 60, 200)).toBeNull() // вертикальный скролл
    expect(swipeTarget('/', -30, 5, 200)).toBeNull() // тап
    expect(swipeTarget('/', -80, 5, 1000)).toBeNull() // держание
  })

  it('is disabled off tab roots', () => {
    expect(swipeTarget('/workouts/abc', -80, 5, 200)).toBeNull()
    expect(swipeTarget('/workouts/abc/run', -80, 5, 200)).toBeNull()
    expect(swipeTarget('/exercises/xyz', 80, 5, 200)).toBeNull()
  })
})
