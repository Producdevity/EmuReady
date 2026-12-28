import axios from 'axios'
import { afterEach, expect, it, vi } from 'vitest'
import { ms } from '@/utils/time'
import { getReleases } from './release-catalog'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('bounds unique tag misses across cache evictions and hour boundaries', async () => {
  const start = Date.parse('2026-01-01T10:59:00Z')
  const hourlyLimit = 2_000
  vi.useFakeTimers({ toFake: ['Date'], now: start })
  const get = vi.spyOn(axios, 'get').mockResolvedValue({ status: 404, headers: {}, data: {} })
  const request = (tag: string) => getReleases({ repo: 'Vita3K/Vita3K', kind: 'tag', tag })

  for (let index = 0; index < hourlyLimit; index++) await request(String(index))
  vi.setSystemTime(start + ms.minutes(59))
  await expect(request('new')).rejects.toMatchObject({ kind: 'TOO_MANY_REQUESTS' })
  expect(await request(String(hourlyLimit - 1))).toMatchObject({ release: null })
  expect(get).toHaveBeenCalledTimes(hourlyLimit)
  vi.setSystemTime(start + ms.hours(1))
  expect(await request('new')).toMatchObject({ release: null })
  expect(get).toHaveBeenCalledTimes(hourlyLimit + 1)
})
