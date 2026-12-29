import axios from 'axios'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { logger } from '@/lib/logger'
import { ms } from '@/utils/time'
import type * as ReleaseCatalog from './release-catalog'

vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn() } }))

const START = Date.parse('2026-01-01T10:59:00Z')
const TAG_REQUESTS_PER_HOUR = 500
const repo = 'Vita3K/Vita3K'
const missing = { status: 404, headers: {}, data: {} }

let getGitHubReleases: typeof ReleaseCatalog.getGitHubReleases

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: START })
  vi.resetModules()
  ;({ getGitHubReleases } = await import('./release-catalog'))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

it('limits made-up tags per hour without taking requests from the lists', async () => {
  const get = vi.spyOn(axios, 'get').mockResolvedValue(missing)
  const byTag = (tag: string) => getGitHubReleases({ repo, kind: 'tag', tag })
  for (let index = 0; index < TAG_REQUESTS_PER_HOUR; index++) await byTag(String(index))

  vi.setSystemTime(START + ms.minutes(59))
  await expect(byTag('new')).rejects.toMatchObject({ kind: 'TOO_MANY_REQUESTS' })
  expect(get).toHaveBeenCalledTimes(TAG_REQUESTS_PER_HOUR)
  expect(await getGitHubReleases({ repo, kind: 'latest' })).toMatchObject({ release: null })

  vi.setSystemTime(START + ms.hours(1))
  expect(await byTag('new')).toMatchObject({ release: null })
})

it('remembers that GitHub no longer has a project', async () => {
  const get = vi.spyOn(axios, 'get').mockResolvedValue(missing)
  const read = () => getGitHubReleases({ repo, kind: 'page', page: 1 })
  await expect(read()).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  await expect(read()).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  expect(get).toHaveBeenCalledOnce()
  expect(logger.warn).not.toHaveBeenCalled()
})

it('names the reason when GitHub answers in another format', async () => {
  vi.spyOn(axios, 'get').mockResolvedValue({ status: 200, headers: {}, data: [{ draft: false }] })
  await expect(getGitHubReleases({ repo, kind: 'page', page: 1 })).rejects.toMatchObject({
    kind: 'INTERNAL_SERVER_ERROR',
  })
  expect(logger.warn).toHaveBeenCalledExactlyOnceWith('GitHub release lookup failed', {
    repo,
    kind: 'page',
    status: undefined,
    reason: 'ZodError',
  })
})
