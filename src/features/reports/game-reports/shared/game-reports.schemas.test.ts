import { describe, expect, it } from 'vitest'
import { encodeReportCursor } from '@/features/reports/shared/report-cursor.schemas'
import { GetGameReportsPageSchema } from './game-reports.schemas'

const gameId = '00000000-0000-4000-a000-000000000001'
const position = {
  createdAt: new Date('2026-11-01T12:00:00.123Z'),
  id: '00000000-0000-4000-a000-000000000002',
}

describe('GetGameReportsPageSchema', () => {
  it('defaults to 20 reports and no cursor', () => {
    expect(GetGameReportsPageSchema.parse({ gameId })).toEqual({ gameId, limit: 20 })
  })

  it.each([1, 50])('accepts a page size of %i', (limit) => {
    expect(GetGameReportsPageSchema.parse({ gameId, limit }).limit).toBe(limit)
  })

  it.each([0, 51, 2.5])('rejects a page size of %s', (limit) => {
    expect(GetGameReportsPageSchema.safeParse({ gameId, limit }).success).toBe(false)
  })

  it('decodes a cursor it encoded, keeping millisecond precision', () => {
    const cursor = encodeReportCursor(position)
    expect(GetGameReportsPageSchema.parse({ gameId, cursor }).cursor).toEqual(position)
  })

  it.each([
    '',
    'not-a-cursor',
    '2026-11-01T12:00:00.123Z',
    '2026-11-01_00000000-0000-4000-a000-000000000002',
    '2026-11-01T12:00:00.123Z_not-a-uuid',
    `${encodeReportCursor(position)}_extra`,
  ])('rejects the malformed cursor %j', (cursor) => {
    const result = GetGameReportsPageSchema.safeParse({ gameId, cursor })
    expect(result.success).toBe(false)
  })
})
