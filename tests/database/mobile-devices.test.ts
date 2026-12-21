import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mobileDevicesRouter } from '@/server/api/routers/mobile/devices'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('mobile-devices')
const devices = mobileDevicesRouter.createCaller({
  prisma: fixtures.db,
  headers: new Headers(),
  session: null,
  apiKey: null,
  viewerId: null,
})

afterAll(fixtures.cleanup)

describe('mobile devices.get pages', () => {
  let brandId: string
  let deviceIds: string[]

  beforeAll(async () => {
    brandId = (await fixtures.createBrand()).id
    deviceIds = []
    for (let index = 0; index < 5; index += 1) {
      deviceIds.push((await fixtures.createDevice({ brandId })).id)
    }
  })

  it('returns every device once across the pages', async () => {
    const pages = await Promise.all(
      [1, 2, 3].map((page) => devices.get({ brandId, limit: 2, page })),
    )

    expect(pages.map((page) => page.devices.map((device) => device.id))).toEqual([
      deviceIds.slice(0, 2),
      deviceIds.slice(2, 4),
      deviceIds.slice(4),
    ])
    expect(pages.map((page) => page.pagination)).toMatchObject([
      { page: 1, pages: 3, offset: 0, hasNextPage: true, hasPreviousPage: false },
      { page: 2, pages: 3, offset: 2, hasNextPage: true, hasPreviousPage: true },
      { page: 3, pages: 3, offset: 4, hasNextPage: false, hasPreviousPage: true },
    ])
  })

  it.each([{}, { page: null }])('returns the first page for %j', async (input) => {
    await expect(devices.get({ brandId, limit: 2, ...input })).resolves.toEqual(
      await devices.get({ brandId, limit: 2, page: 1 }),
    )
  })
})
