import { beforeEach, describe, expect, it, vi } from 'vitest'

const nextCacheMocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}))

vi.mock('next/cache', () => nextCacheMocks)

const {
  invalidatePcListing,
  invalidateReportsSeo,
  refreshHardwareCatalog,
  revalidateByTag,
  withdrawGameFromPublicCaches,
} = await import('./invalidation')

describe('cache invalidation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('uses the stale-while-revalidate profile for tag invalidation', async () => {
    await revalidateByTag('games')

    expect(nextCacheMocks.revalidateTag).toHaveBeenCalledWith('games', 'max')
  })

  it('expires a reclassified game and the sitemaps at once', async () => {
    await withdrawGameFromPublicCaches('game-1')

    expect(nextCacheMocks.revalidateTag).toHaveBeenCalledWith('game-game-1', { expire: 0 })
    expect(nextCacheMocks.revalidateTag).toHaveBeenCalledWith('sitemap', { expire: 0 })
    expect(nextCacheMocks.revalidatePath).toHaveBeenCalledWith('/games/game-1')
    expect(nextCacheMocks.revalidatePath).toHaveBeenCalledWith('/sitemap.xml')
  })

  it('shows a changed emulator or device on its pages at once', () => {
    refreshHardwareCatalog()

    for (const tag of ['emulators', 'devices', 'sitemap']) {
      expect(nextCacheMocks.revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 })
    }
    expect(nextCacheMocks.revalidatePath).toHaveBeenCalledWith('/sitemap.xml')
  })

  it('invalidates PC listing paths and tags consistently', async () => {
    await invalidatePcListing('pc-listing-1')

    expect(nextCacheMocks.revalidatePath).toHaveBeenCalledWith('/pc-listings/pc-listing-1')
    expect(nextCacheMocks.revalidateTag).toHaveBeenCalledWith('pc-listing-pc-listing-1', 'max')
  })

  it('deduplicates related PC Report tags for updates', async () => {
    await invalidateReportsSeo([
      {
        reportType: 'pc',
        id: 'pc-listing-1',
        gameId: 'old-game',
        emulatorId: 'emulator-1',
        cpuId: 'old-cpu',
        gpuId: 'gpu-1',
      },
      {
        reportType: 'pc',
        id: 'pc-listing-1',
        gameId: 'new-game',
        emulatorId: 'emulator-1',
        cpuId: 'new-cpu',
        gpuId: 'gpu-1',
      },
    ])

    expect(nextCacheMocks.revalidatePath).toHaveBeenCalledWith('/pc-listings/pc-listing-1')
    expect(nextCacheMocks.revalidatePath).toHaveBeenCalledWith('/pc-listings')
    expect(nextCacheMocks.revalidatePath).toHaveBeenCalledWith('/sitemap.xml')
    const tags = nextCacheMocks.revalidateTag.mock.calls.map((call) => call[0])
    expect(tags.toSorted((a, b) => a.localeCompare(b))).toEqual(
      [
        'cpu-new-cpu',
        'cpu-old-cpu',
        'emulator-emulator-1',
        'game-new-game',
        'game-old-game',
        'gpu-gpu-1',
        'pc-listing-pc-listing-1',
        'pc-listings',
        'sitemap',
      ].toSorted((a, b) => a.localeCompare(b)),
    )
  })

  it('invalidates Handheld Report paths and tags consistently', async () => {
    await invalidateReportsSeo([
      {
        reportType: 'handheld',
        id: 'listing-1',
        gameId: 'game-1',
        deviceId: 'device-1',
        emulatorId: 'emulator-1',
      },
    ])

    expect(nextCacheMocks.revalidatePath).toHaveBeenCalledWith('/listings/listing-1')
    expect(nextCacheMocks.revalidatePath).toHaveBeenCalledWith('/listings')
    expect(nextCacheMocks.revalidatePath).toHaveBeenCalledWith('/sitemap.xml')
    const tags = nextCacheMocks.revalidateTag.mock.calls.map((call) => call[0])
    expect(tags.toSorted((a, b) => a.localeCompare(b))).toEqual(
      [
        'device-device-1',
        'emulator-emulator-1',
        'game-game-1',
        'listing-listing-1',
        'listings',
        'sitemap',
      ].toSorted((a, b) => a.localeCompare(b)),
    )
  })
})
