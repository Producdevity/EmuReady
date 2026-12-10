import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type DriverVersions } from '../shared/driver-version.schemas'

vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')
vi.unmock('@orm')
vi.unmock('@orm/client')
vi.unmock('@/server/api/mobileContext')
vi.mock('@/server/db', () => ({ prisma: {} }))
const mocks = vi.hoisted(() => ({ getDriverVersions: vi.fn<() => Promise<DriverVersions>>() }))
vi.mock('./driver-catalog', () => mocks)

const { driverVersionsRouter } = await import('./driver.router')
const { mobileDriverVersionsRouter } = await import('@/server/api/routers/mobile/driverVersions')
const { prisma } = await import('@/server/db')

const web = driverVersionsRouter.createCaller({ session: null, prisma, headers: new Headers() })
const releases = Array.from({ length: 30 }, (_, index) => ({
  label: `[Kimchi Turnip] v${index}`,
  value: `[Kimchi Turnip] v${index}|||turnip_v${index}.zip`,
}))
const qualcomm = {
  label: '[Qualcomm] 849.0 (qcom-849_Gmem.zip)',
  value: '[Qualcomm] 849.0|||qcom-849_Gmem.zip',
}

beforeEach(() => {
  mocks.getDriverVersions.mockResolvedValue({
    releases: [...releases, qualcomm],
    rateLimited: false,
  })
})

describe('driverVersions.search', () => {
  it('returns one page at a time and says when there is more', async () => {
    const first = await web.search({})
    expect(first.releases).toEqual(releases.slice(0, 20))
    expect(first.hasMore).toBe(true)

    const second = await web.search({ offset: 20 })
    expect(second.releases).toEqual([...releases.slice(20), qualcomm])
    expect(second.hasMore).toBe(false)
  })

  it('reports no further page when the last one is exactly full', async () => {
    expect((await web.search({ limit: 31 })).hasMore).toBe(false)
  })

  it.each(['gmem 849', 'QUALCOMM', 'qcom-849_Gmem.zip'])('finds "%s"', async (search) => {
    const page = await web.search({ search })
    expect(page.releases).toEqual([qualcomm])
    expect(page.hasMore).toBe(false)
  })

  it('never hands out the whole list in one request', async () => {
    await expect(web.search({ limit: 101 })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })

  it('passes on why the list is empty', async () => {
    mocks.getDriverVersions.mockResolvedValue({
      releases: [],
      rateLimited: true,
      errorMessage: 'GitHub rate limit exceeded.',
    })
    expect(await web.search({})).toEqual({
      releases: [],
      hasMore: false,
      rateLimited: true,
      errorMessage: 'GitHub rate limit exceeded.',
    })
  })

  it('gives the app the same results as the website', async () => {
    const mobile = mobileDriverVersionsRouter.createCaller({
      session: null,
      viewerId: null,
      apiKey: null,
      prisma,
      headers: new Headers(),
    })
    expect(await mobile.search({ search: 'v2', limit: 5 })).toEqual(
      await web.search({ search: 'v2', limit: 5 }),
    )
  })
})

describe('driverVersions.byFilename', () => {
  it('finds the driver an emulator config points to', async () => {
    expect(await web.byFilename({ filename: '/gpu_drivers/qcom-849_Gmem.zip' })).toEqual(qualcomm)
  })

  it('returns nothing for a file no source lists', async () => {
    expect(await web.byFilename({ filename: 'my-build.zip' })).toBeNull()
  })
})
