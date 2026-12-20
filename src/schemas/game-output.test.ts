import { describe, expect, it } from 'vitest'
import { GamesListOutputSchema } from '@/schemas/game'
import { RawgSearchGamesOutputSchema } from '@/schemas/rawg'
import { TgdbSearchGamesOutputSchema } from '@/schemas/tgdb'
import { ApprovalStatus } from '@orm'

const pagination = {
  total: 1,
  pages: 1,
  page: 1,
  offset: 0,
  limit: 20,
  hasNextPage: false,
  hasPreviousPage: false,
}

describe('game list output', () => {
  it('drops private submitter fields', () => {
    const game = {
      id: '00000000-0000-4000-a000-000000000001',
      title: 'Mario Kart World',
      normalizedTitle: 'mario kart world',
      systemId: '00000000-0000-4000-a000-000000000002',
      imageUrl: null,
      boxartUrl: null,
      bannerUrl: null,
      tgdbGameId: null,
      metadata: null,
      isErotic: false,
      ageRating: null,
      status: ApprovalStatus.APPROVED,
      submittedBy: '00000000-0000-4000-a000-000000000003',
      submittedAt: new Date('2026-01-01'),
      approvedBy: null,
      approvedAt: null,
      createdAt: new Date('2026-01-01'),
      system: { id: '00000000-0000-4000-a000-000000000002', name: 'Nintendo Switch 2' },
      submitter: {
        id: '00000000-0000-4000-a000-000000000003',
        name: 'Author',
        email: 'author@example.com',
      },
      _count: { listings: 1, pcListings: 0 },
    }

    const parsed = GamesListOutputSchema.parse({ games: [game], pagination })

    expect(parsed.games[0].submitter).toEqual({
      id: '00000000-0000-4000-a000-000000000003',
      name: 'Author',
    })
  })
})

describe('third-party game search output', () => {
  it('drops the RAWG pagination links that carry the API key', () => {
    const parsed = RawgSearchGamesOutputSchema.parse({
      count: 0,
      next: 'https://api.rawg.io/api/games?key=secret&page=2',
      previous: null,
      results: [],
    })

    expect(parsed).toEqual({ count: 0, results: [] })
  })

  it('drops the TGDB quota and pagination links', () => {
    const parsed = TgdbSearchGamesOutputSchema.parse({
      code: 200,
      status: 'Success',
      remaining_monthly_allowance: 100,
      extra_allowance: 0,
      pages: { previous: null, current: 'https://api.thegamesdb.net/?apikey=secret', next: null },
      data: { count: 0, games: [] },
    })

    expect(parsed).toEqual({ data: { count: 0, games: [] } })
  })
})
