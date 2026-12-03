import { describe, expect, it } from 'vitest'

import { normalizeLink } from './links'

describe('normalizeLink', () => {
  it('prepends https:// to a scheme-less link', () => {
    expect(normalizeLink('youtube.com/watch?v=1')).toBe('https://youtube.com/watch?v=1')
  })

  it('keeps http and https links intact', () => {
    expect(normalizeLink('https://example.com/a')).toBe('https://example.com/a')
    expect(normalizeLink('http://example.com/a')).toBe('http://example.com/a')
  })

  it('trims whitespace and ignores case of the scheme', () => {
    expect(normalizeLink('  HTTPS://Example.com  ')).toBe('HTTPS://Example.com')
  })

  it('returns an empty string for empty input', () => {
    expect(normalizeLink('')).toBe('')
    expect(normalizeLink('   ')).toBe('')
  })
})
