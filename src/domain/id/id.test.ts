import { describe, expect, it, vi } from 'vitest'

import { newId } from './id'

describe('newId', () => {
  it('returns unique non-empty ids on repeated calls', () => {
    const a = newId()
    const b = newId()

    expect(a).not.toBe('')
    expect(a).not.toBe(b)
  })

  it('falls back when crypto.randomUUID is unavailable (insecure context)', () => {
    vi.stubGlobal('crypto', {})

    expect(newId()).toMatch(/^[a-z0-9]+-[a-z0-9]+$/)

    vi.unstubAllGlobals()
  })
})
