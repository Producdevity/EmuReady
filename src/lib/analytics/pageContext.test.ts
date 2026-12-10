import { afterEach, describe, expect, it, vi } from 'vitest'
import { getPageContext } from './pageContext'

function visit(path: string, options: { title?: string; referrer?: string } = {}) {
  window.history.replaceState(null, '', path)
  document.title = options.title ?? 'EmuReady'
  vi.spyOn(document, 'referrer', 'get').mockReturnValue(options.referrer ?? '')
  return getPageContext()
}

describe('getPageContext', () => {
  const origin = window.location.origin

  afterEach(() => {
    vi.restoreAllMocks()
    window.history.replaceState(null, '', '/')
  })

  it.each([
    ['/listings', '/listings'],
    ['/listings?search=secret&page=2#top', '/listings'],
    ['/?search=secret&utm_source=discord&gclid=abc', '/?utm_source=discord&gclid=abc'],
  ])('reports %s as %s', (path, expected) => {
    expect(visit(path).page_location).toBe(`${origin}${expected}`)
  })

  it('reports a profile without its user ID or display name', () => {
    expect(visit('/users/user-1?tab=votes', { title: 'Jane Doe | User Profile' })).toEqual({
      page_location: `${origin}/users/:id`,
      page_title: 'User Profile',
      page_referrer: '',
      content_group: 'user_profile',
    })
  })

  it('hides a display name that is still in the title after leaving a profile', () => {
    expect(visit('/games', { title: 'Jane Doe | User Profile' }).page_title).toBe('User Profile')
  })

  it('keeps the title of other pages', () => {
    expect(visit('/games', { title: 'Games | EmuReady' }).page_title).toBe('Games | EmuReady')
  })

  it.each([
    ['another site', 'https://www.google.com/search?q=secret', 'https://www.google.com/'],
    ['a search on this site', `${origin}/games?search=secret`, `${origin}/games`],
    ['a profile on this site', `${origin}/users/user-1`, `${origin}/users/:id`],
    ['no referrer', '', ''],
  ])('cleans a referrer from %s', (_source, referrer, expected) => {
    expect(visit('/games', { referrer }).page_referrer).toBe(expected)
  })
})
