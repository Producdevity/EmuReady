import { describe, expect, it } from 'vitest'
import { getCatalogRedirect } from './old-catalog-address'

const ID = '5a1c9e4e-7a50-4f0e-9d0c-6f3cf3a1b111'

describe('getCatalogRedirect', () => {
  it.each([
    [`/emulators?emulatorId=${ID}`, `/emulators/${ID}`],
    [`/emulators?search=switch&order=reports&emulatorId=${ID}`, `/emulators/${ID}`],
    [`/devices?deviceId=${ID}`, `/devices/${ID}`],
    [`/devices?socId=${ID}&deviceId=${ID}`, `/devices/${ID}`],
    [`/devices?socId=${ID}`, `/devices?chip=${ID}`],
    ['/devices?deviceId=a%2Fb', '/devices/a%2Fb'],
  ])('leads from %s to %s', (from, to) => {
    const { pathname, searchParams } = new URL(from, 'https://example.test')
    expect(getCatalogRedirect(pathname, searchParams)).toBe(to)
  })

  it.each([
    '/emulators',
    '/emulators?search=switch',
    '/emulators?emulatorId=',
    `/emulators?socId=${ID}`,
    `/devices?chip=${ID}`,
    `/listings?deviceId=${ID}`,
    `/?deviceId=${ID}`,
  ])('leaves %s alone', (address) => {
    const { pathname, searchParams } = new URL(address, 'https://example.test')
    expect(getCatalogRedirect(pathname, searchParams)).toBeNull()
  })
})
