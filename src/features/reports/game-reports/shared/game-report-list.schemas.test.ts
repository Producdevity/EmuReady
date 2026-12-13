import { describe, expect, it } from 'vitest'
import { GetGameHandheldReportsSchema, GetGamePcReportsSchema } from './game-report-list.schemas'

const gameId = '00000000-0000-4000-a000-000000000001'

describe('game page report inputs', () => {
  it('defaults to the first page of 20 newest reports without filters', () => {
    expect(GetGameHandheldReportsSchema.parse({ gameId })).toEqual({
      gameId,
      page: 1,
      limit: 20,
      sort: 'newest',
      deviceIds: [],
      emulatorIds: [],
      performanceIds: [],
    })
    expect(GetGamePcReportsSchema.parse({ gameId })).toMatchObject({
      cpuIds: [],
      gpuIds: [],
      osList: [],
    })
  })

  it.each([
    { limit: 51 },
    { limit: 0 },
    { page: 0 },
    { page: 1.5 },
    { sort: 'oldest' },
    { deviceIds: ['not-a-uuid'] },
  ])('rejects %j', (input) => {
    expect(GetGameHandheldReportsSchema.safeParse({ gameId, ...input }).success).toBe(false)
  })

  it('rejects an unknown operating system', () => {
    expect(GetGamePcReportsSchema.safeParse({ gameId, osList: ['DOS'] }).success).toBe(false)
  })
})
