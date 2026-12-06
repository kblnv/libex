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

  it('mdWords pluralizes ru and uses ru weekday labels', async () => {
    const { setLocale, mdWords } = await import('../i18n')

    setLocale('ru')
    const w = mdWords()
    expect(w.title).toBe('libex — мои тренировки')
    expect(w.dayLabels[0]).toBe('Пн')
    expect(w.sets(1)).toBe('1 подход')
    expect(w.sets(3)).toBe('3 подхода')
    expect(w.sets(5)).toBe('5 подходов')
    expect(w.reps(2)).toBe('2 повторения')
    expect(w.seconds(45)).toBe('45 секунд')
    expect(w.rest(60)).toBe('отдых 60 сек')

    setLocale('en')
    const e = mdWords()
    expect(e.title).toBe('libex — my workouts')
    expect(e.rest(60)).toBe('rest 60 sec')
    expect(e.sets(1)).toBe('1 set')
    expect(e.dayLabels[0]).toBe('Mo')
  })
})
