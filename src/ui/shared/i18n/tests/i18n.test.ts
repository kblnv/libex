import { beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
})

describe('i18n locale', () => {
  it('applies the stored locale to <html lang> on load', async () => {
    document.documentElement.lang = 'en'
    localStorage.setItem('app-locale', 'ru')

    await import('../i18n')

    expect(document.documentElement.lang).toBe('ru')
  })

  it('falls back to en for an unknown stored locale', async () => {
    document.documentElement.lang = 'ru'
    localStorage.setItem('app-locale', 'fr')

    await import('../i18n')

    expect(document.documentElement.lang).toBe('en')
  })

  it('keeps <html lang> in sync when the locale is switched', async () => {
    const { setLocale } = await import('../i18n')

    setLocale('ru')
    expect(document.documentElement.lang).toBe('ru')

    setLocale('en')
    expect(document.documentElement.lang).toBe('en')
  })
})
