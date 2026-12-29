import { describe, expect, it } from 'vitest'
import { androidAppLink, isAppPath } from './app-links'

const ID = 'ff94a39f-df01-4164-87bc-768b9fb51913'

describe('app links', () => {
  it.each([`/listings/${ID}`, `/pc-listings/${ID}`, `/games/${ID}`, `/users/${ID}`])(
    'knows that the app can open %s',
    (pathname) => expect(isAppPath(pathname)).toBe(true),
  )

  it.each(['/', '/listings', '/listings/new', `/admin/games/${ID}`, `/listings/${ID}/edit`])(
    'knows that the app has no screen for %s',
    (pathname) => expect(isAppPath(pathname)).toBe(false),
  )

  it('opens the page in the app, or the free app on Google Play', () => {
    expect(androidAppLink(`/games/${ID}`)).toBe(
      `intent://www.emuready.com/games/${ID}#Intent;scheme=emuready;` +
        'S.browser_fallback_url=https%3A%2F%2Fplay.google.com%2Fstore%2Fapps%2Fdetails%3Fid%3Dcom.producdevity.emureadylite;end',
    )
  })
})
