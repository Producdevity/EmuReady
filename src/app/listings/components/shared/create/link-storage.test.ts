import { afterEach, expect, it, vi } from 'vitest'
import { forgetLinkConfig, moveConfigOutOfAddress, readLinkConfig } from './link-storage'

const id = '0b8f2c4e-6a1d-4f3b-9c57-2e8d1a7f4b60'

function openAddress(address: string) {
  window.history.replaceState(null, '', address)
}

afterEach(() => {
  vi.restoreAllMocks()
  forgetLinkConfig()
  openAddress('/')
})

it('keeps the configuration for the same link only', () => {
  openAddress(`/listings/new?emulatorId=${id}#config=QUFB`)
  expect(moveConfigOutOfAddress()).toBe(true)
  expect(window.location.href).toMatch(`/listings/new?emulatorId=${id}`)
  expect(window.location.hash).toBe('')
  expect(readLinkConfig(new URLSearchParams({ emulatorId: id }))).toBe('QUFB')
  expect(readLinkConfig(new URLSearchParams({ emulatorId: id, extra: '1' }))).toBe('QUFB')
  expect(readLinkConfig(new URLSearchParams())).toBeNull()
})

it('leaves another fragment alone', () => {
  openAddress('/listings/new#/sso-callback?after=1')
  expect(moveConfigOutOfAddress()).toBe(false)
  expect(window.location.hash).toBe('#/sso-callback?after=1')
})

it('keeps the configuration out of the address when the browser blocks storage', () => {
  openAddress(`/listings/new?emulatorId=${id}#config=QUFB`)
  vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
    throw new DOMException('Blocked', 'SecurityError')
  })
  moveConfigOutOfAddress()
  expect(window.location.hash).toBe('')
  expect(readLinkConfig(new URLSearchParams({ emulatorId: id }))).toBe('QUFB')

  forgetLinkConfig()
  expect(readLinkConfig(new URLSearchParams({ emulatorId: id }))).toBeNull()
})
