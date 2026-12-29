import { beforeEach, expect, it, vi } from 'vitest'
import { reportRatingsCache } from '@/server/utils/cache/instances'
import { ReportRatingsService } from './report-ratings.service'

const ratingScale = vi.fn().mockResolvedValue([
  { id: 7, rank: 1, label: 'Perfect' },
  { id: 6, rank: 2, label: 'Great' },
])
const byRating = vi.fn().mockResolvedValue([{ key: null, performanceId: 7, count: 2 }])
const newestAt = new Date('2026-12-23T10:00:00Z')
const newestByRating = vi.fn().mockResolvedValue(new Map([[7, newestAt]]))
const service = new ReportRatingsService({ ratingScale, byRating, newestByRating })
const deviceId = '00000000-0000-4000-a000-000000000001'

beforeEach(() => {
  reportRatingsCache.clear()
  byRating.mockClear()
})

it('names every rating, also those without reports', async () => {
  await expect(service.counts({}, false)).resolves.toEqual([
    { rank: 1, label: 'Perfect', count: 2, newestAt },
    { rank: 2, label: 'Great', count: 0, newestAt: null },
  ])
})

it('reads the counts once until the cache is cleared', async () => {
  const first = await service.counts({ deviceId }, false)
  const second = await service.counts({ deviceId }, false)
  expect(second).toEqual(first)
  expect(byRating).toHaveBeenCalledTimes(1)

  reportRatingsCache.clear()
  await service.counts({ deviceId }, false)
  expect(byRating).toHaveBeenCalledTimes(2)
})

it('keeps devices, chips, emulators and viewers of adult games apart', async () => {
  await service.counts({}, false)
  await service.counts({ deviceId }, false)
  await service.counts({ socId: deviceId }, false)
  await service.counts({ emulatorId: deviceId }, false)
  await service.counts({ deviceId }, true)

  expect(byRating).toHaveBeenCalledTimes(5)
})

it('counts the reports of all devices with a chip', async () => {
  await service.counts({ socId: deviceId }, false)

  expect(byRating).toHaveBeenCalledExactlyOnceWith({
    type: 'handheld',
    where: expect.objectContaining({ device: { socId: deviceId } }),
  })
})

it('counts PC Reports by graphics card or processor', async () => {
  await service.pcCounts({ gpuId: deviceId }, false)
  await service.pcCounts({ cpuId: deviceId }, false)

  expect(byRating.mock.calls).toEqual([
    [{ type: 'pc', where: expect.objectContaining({ gpuId: deviceId }) }],
    [{ type: 'pc', where: expect.objectContaining({ cpuId: deviceId }) }],
  ])
})
