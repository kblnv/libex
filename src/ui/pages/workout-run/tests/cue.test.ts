import { afterEach, describe, expect, it, vi } from 'vitest'

import { playRestEndCue } from '@/ui/pages/workout-run/cue'

afterEach(() => {
  Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true })
})

describe('playRestEndCue', () => {
  it('vibrates with a double-pulse pattern on rest end', () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })

    playRestEndCue()

    expect(vibrate).toHaveBeenCalledWith([200, 100, 200])
  })

  it('does not throw when vibration is unsupported', () => {
    Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true })

    expect(() => playRestEndCue()).not.toThrow()
  })
})
