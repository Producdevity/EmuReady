import { describe, it, expect } from 'vitest'
import getSafePlaceholderImageUrl from './getSafePlaceholderImageUrl'

describe('getSafePlaceholderImageUrl', () => {
  it('creates a placeholder URL with the title', () => {
    const title = 'Game Title'
    const result = getSafePlaceholderImageUrl(title)

    expect(result).toContain('https://placehold.co/')
    expect(new URL(result).pathname).toBe('/400x300/9ca3af/1e293b/webp')
    expect(result).toContain(encodeURIComponent(title))
  })

  it.each([null, undefined])('leaves the text empty for %s', (title) => {
    expect(new URL(getSafePlaceholderImageUrl(title)).searchParams.get('text')).toBe('')
  })

  it('removes non-printable ASCII characters', () => {
    const titleWithNonASCII = 'Game\u0000\u0001Title'
    const result = getSafePlaceholderImageUrl(titleWithNonASCII)

    expect(result).toContain(encodeURIComponent('GameTitle'))
    expect(result).not.toContain(encodeURIComponent('Game\u0000\u0001Title'))
  })

  it('removes potentially dangerous characters', () => {
    const titleWithDangerousChars = 'Game[Title](with)%dangerous/chars+'
    const result = getSafePlaceholderImageUrl(titleWithDangerousChars)

    expect(result).toContain(encodeURIComponent('GameTitlewithda'))
    expect(result).not.toContain(encodeURIComponent('['))
    expect(result).not.toContain(encodeURIComponent(']'))
    expect(result).not.toContain(encodeURIComponent('('))
    expect(result).not.toContain(encodeURIComponent(')'))
    expect(result).not.toContain(encodeURIComponent('%'))
    expect(result).not.toContain(encodeURIComponent('/'))
    expect(result).not.toContain(encodeURIComponent('+'))
  })

  it('trims whitespace from title', () => {
    const titleWithWhitespace = '  Game Title  '
    const result = getSafePlaceholderImageUrl(titleWithWhitespace)

    expect(result).toContain(encodeURIComponent('Game Title'))
    expect(result).not.toContain(encodeURIComponent('  Game Title  '))
  })

  it('limits title length to 15 characters', () => {
    const longTitle = 'This is a very long game title that exceeds the limit'
    const result = getSafePlaceholderImageUrl(longTitle)

    expect(result).toContain(encodeURIComponent('This is a very'))
    expect(result).not.toContain(encodeURIComponent('long'))
  })
})
