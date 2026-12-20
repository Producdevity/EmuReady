import { describe, expect, it } from 'vitest'
import { GetReportVerdictsSchema, MAX_VERDICT_GAMES } from './report-verdict.schemas'

function gameId(index: number): string {
  return `00000000-0000-4000-a000-${String(index).padStart(12, '0')}`
}

const deviceId = '00000000-0000-4000-b000-000000000001'

describe('GetReportVerdictsSchema', () => {
  it('asks for Handheld Reports unless told otherwise', () => {
    expect(GetReportVerdictsSchema.parse({ gameIds: [gameId(1)] }).kind).toBe('handheld')
  })

  it(`takes between 1 and ${MAX_VERDICT_GAMES} games`, () => {
    const games = (count: number) => Array.from({ length: count }, (_, index) => gameId(index))
    expect(GetReportVerdictsSchema.safeParse({ gameIds: [] }).success).toBe(false)
    expect(GetReportVerdictsSchema.safeParse({ gameIds: games(MAX_VERDICT_GAMES) }).success).toBe(
      true,
    )
    expect(
      GetReportVerdictsSchema.safeParse({ gameIds: games(MAX_VERDICT_GAMES + 1) }).success,
    ).toBe(false)
  })

  it('keeps hardware to its report kind', () => {
    const gameIds = [gameId(1)]
    expect(GetReportVerdictsSchema.safeParse({ gameIds, kind: 'pc', deviceId }).success).toBe(false)
    expect(
      GetReportVerdictsSchema.safeParse({ gameIds, kind: 'pc', socId: deviceId }).success,
    ).toBe(false)
    expect(GetReportVerdictsSchema.safeParse({ gameIds, cpuId: deviceId }).success).toBe(false)
    expect(
      GetReportVerdictsSchema.safeParse({ gameIds, kind: 'pc', cpuId: deviceId }).success,
    ).toBe(true)
  })
})
