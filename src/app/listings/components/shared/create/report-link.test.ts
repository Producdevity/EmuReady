import { describe, expect, it } from 'vitest'
import { decodeLinkConfig, getValidId, MAX_LINK_CONFIG_LENGTH } from './report-link'

const id = '0b8f2c4e-6a1d-4f3b-9c57-2e8d1a7f4b60'

describe('decodeLinkConfig', () => {
  // Contains the characters that differ between base64 and base64url.
  const text = '[Renderer]\nname=üÿþゼルダ??>>~~\n'

  it.each([
    ['base64url without padding', Buffer.from(text).toString('base64url')],
    [
      'base64url with padding',
      Buffer.from(text).toString('base64').replaceAll('+', '-').replaceAll('/', '_'),
    ],
  ])('reads %s', (_, encoded) => {
    expect(decodeLinkConfig(encoded)).toBe(text)
  })

  it.each([
    ['nothing', ''],
    ['other characters', '***'],
    ['bytes that are not UTF-8', Buffer.from([0xff, 0xfe, 0x41]).toString('base64url')],
  ])('refuses %s', (_, encoded) => {
    expect(() => decodeLinkConfig(encoded)).toThrow('The settings in the link could not be read.')
  })

  it('takes a configuration up to the size limit', () => {
    expect(decodeLinkConfig('A'.repeat(MAX_LINK_CONFIG_LENGTH))).not.toBe('')
    expect(() => decodeLinkConfig('A'.repeat(MAX_LINK_CONFIG_LENGTH + 1))).toThrow(
      'The settings in the link are too large.',
    )
  })
})

it('reads an ID in capitals, as other apps can write it', () => {
  expect(getValidId(new URLSearchParams({ gameId: id.toUpperCase() }), 'gameId')).toBe(id)
})
