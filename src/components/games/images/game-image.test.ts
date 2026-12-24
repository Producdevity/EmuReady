import { expect, it } from 'vitest'
import { getImageAddressError } from './game-image'

const KNOWN = 'https://images.igdb.com/igdb/image/upload/t_cover_big/co213p.webp'
const UNKNOWN = 'https://images.example.com/cover.webp'

it.each([
  ['', false],
  ['   ', false],
  [KNOWN, false],
  [KNOWN, true],
  [UNKNOWN, true],
])('accepts "%s" (any address allowed: %s)', (address, canUseAnyAddress) => {
  expect(getImageAddressError(address, canUseAnyAddress)).toBeNull()
})

it('refuses the addresses that the server refuses', () => {
  expect(getImageAddressError(UNKNOWN, false)).toMatch(/Choose an image from a search/)
  expect(getImageAddressError('http://images.igdb.com/a.webp', true)).toBe(
    'Image URL must use HTTPS.',
  )
})
