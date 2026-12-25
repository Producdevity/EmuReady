import { describe, expect, it } from 'vitest'
import { getNotificationHref } from './notification-href'

describe('getNotificationHref', () => {
  it('uses the address of the notification', () => {
    expect(getNotificationHref({ actionUrl: '/feed', metadata: { gameId: 'game' } })).toBe('/feed')
  })

  it.each([
    [{ listingId: 'report', gameId: 'game' }, '/listings/report'],
    [{ gameId: 'game' }, '/games/game'],
    [{ userId: 'user' }, '/users/user'],
  ])('finds the subject of an older notification in %o', (metadata, href) => {
    expect(getNotificationHref({ actionUrl: null, metadata })).toBe(href)
  })

  it.each([null, {}, 'text', { gameId: 4 }])('has no address for %o', (metadata) => {
    expect(getNotificationHref({ actionUrl: null, metadata })).toBeNull()
  })
})
