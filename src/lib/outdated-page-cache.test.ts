import { afterEach, describe, expect, it, vi } from 'vitest'
import { deleteOutdatedPageCaches } from './outdated-page-cache'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('deleteOutdatedPageCaches', () => {
  it('deletes the old navigation data and keeps the images and other caches', async () => {
    const remove = vi.fn().mockResolvedValue(true)
    vi.stubGlobal('caches', {
      keys: () => Promise.resolve(['emuready_v0.15.0', 'emuready_images_v0.15.0', 'other']),
      delete: remove,
    })

    await deleteOutdatedPageCaches()

    expect(remove.mock.calls).toEqual([['emuready_v0.15.0']])
  })

  it('does nothing in a browser without cache storage', async () => {
    await expect(deleteOutdatedPageCaches()).resolves.toBeUndefined()
  })
})
