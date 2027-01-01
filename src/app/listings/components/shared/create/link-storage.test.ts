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

function blockStorage() {
  vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
    throw new DOMException('Blocked', 'SecurityError')
  })
}

function fillStorage() {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Full', 'QuotaExceededError')
  })
}

it('removes the configuration of an earlier link that the full storage still holds', async () => {
  openAddress(`/listings/new?emulatorId=${id}#config=QUFB`)
  moveConfigOutOfAddress()
  openAddress(`/listings/new?emulatorId=${id}#config=QkJC`)
  fillStorage()
  moveConfigOutOfAddress()

  vi.resetModules()
  const afterReload = await import('./link-storage')
  expect(afterReload.readLinkConfig(new URLSearchParams({ emulatorId: id }))).toBeNull()
})

it.each([
  ['blocks its storage', blockStorage],
  ['has no storage left', fillStorage],
])('keeps the configuration out of the address when the browser %s', (_case, breakStorage) => {
  openAddress(`/listings/new?emulatorId=${id}#config=QUFB`)
  breakStorage()
  moveConfigOutOfAddress()
  expect(window.location.hash).toBe('')
  expect(readLinkConfig(new URLSearchParams({ emulatorId: id }))).toBe('QUFB')

  forgetLinkConfig()
  expect(readLinkConfig(new URLSearchParams({ emulatorId: id }))).toBeNull()
})
