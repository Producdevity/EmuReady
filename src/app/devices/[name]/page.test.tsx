import { describe, expect, it, vi } from 'vitest'
import { generateMetadata as getEmulatorMetadata } from '@/app/emulators/[name]/page'
import { generateMetadata as getDeviceMetadata } from './page'

vi.mock('@/server/db/seo-queries', () => ({
  getDeviceForSEO: async () => null,
  getEmulatorForSEO: async () => null,
}))
vi.mock('@/server/api/first-pages', () => ({ getFirstDevice: vi.fn(), getFirstEmulator: vi.fn() }))

describe('an address with a percent sign that encodes nothing', () => {
  it.each([
    ['device', getDeviceMetadata],
    ['emulator', getEmulatorMetadata],
  ])('is an unknown %s', async (_kind, getMetadata) => {
    const metadata = await getMetadata({ params: Promise.resolve({ name: '50%' }) })
    expect(metadata.robots).toEqual({ index: false })
  })
})
