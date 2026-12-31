import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  decodeLinkConfig,
  forgetLinkConfig,
  getValidId,
  keepLinkConfig,
  MAX_LINK_CONFIG_LENGTH,
  readLinkConfig,
} from './report-link'

const id = '0b8f2c4e-6a1d-4f3b-9c57-2e8d1a7f4b60'

afterEach(() => {
  vi.restoreAllMocks()
  forgetLinkConfig()
  window.history.replaceState(null, '', '/')
})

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
    ['an impossible length', 'AAAAA'],
    ['bytes that are not UTF-8', Buffer.from([0xff, 0xfe, 0x41]).toString('base64url')],
  ])('refuses %s', (_, encoded) => {
    expect(() => decodeLinkConfig(encoded)).toThrow('The settings in the link could not be read.')
  })

  it('checks the size before it decodes', () => {
    const decode = vi.spyOn(globalThis, 'atob')
    expect(decodeLinkConfig('QUFB'.repeat(MAX_LINK_CONFIG_LENGTH / 4))).toMatch(/^A+$/)
    decode.mockClear()
    expect(() => decodeLinkConfig('A'.repeat(MAX_LINK_CONFIG_LENGTH + 1))).toThrow(
      'The settings in the link are too large.',
    )
    expect(decode).not.toHaveBeenCalled()
  })
})

describe('keepLinkConfig', () => {
  it('keeps the configuration for the same link only', () => {
    window.history.replaceState(null, '', `/listings/new?emulatorId=${id}#config=QUFB`)
    expect(keepLinkConfig()).toBe(true)
    expect(window.location.href).toMatch(`/listings/new?emulatorId=${id}`)
    expect(window.location.hash).toBe('')
    expect(readLinkConfig(new URLSearchParams({ emulatorId: id }))).toBe('QUFB')
    expect(readLinkConfig(new URLSearchParams({ emulatorId: id, extra: '1' }))).toBe('QUFB')
    expect(readLinkConfig(new URLSearchParams())).toBeNull()
  })

  it('leaves another fragment alone', () => {
    window.history.replaceState(null, '', '/listings/new#/sso-callback?after=1')
    expect(keepLinkConfig()).toBe(false)
    expect(window.location.hash).toBe('#/sso-callback?after=1')
  })

  it('cleans the address also when the browser blocks storage', () => {
    window.history.replaceState(null, '', `/listings/new?emulatorId=${id}#config=QUFB`)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    expect(keepLinkConfig()).toBe(true)
    expect(window.location.hash).toBe('')
    expect(readLinkConfig(new URLSearchParams({ emulatorId: id }))).toBe('QUFB')
    expect(readLinkConfig(new URLSearchParams())).toBeNull()
  })
})

it('accepts only UUIDs, in any case', () => {
  expect(getValidId(new URLSearchParams({ gameId: id.toUpperCase() }), 'gameId')).toBe(id)
  expect(getValidId(new URLSearchParams({ gameId: `${id}'` }), 'gameId')).toBeNull()
  expect(getValidId(new URLSearchParams(), 'gameId')).toBeNull()
})
