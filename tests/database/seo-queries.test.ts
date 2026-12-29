import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  getApprovedGamesForSitemap,
  getApprovedReportsForSitemap,
  getGameForSEO,
  getReportForSEO,
} from '@/server/db/seo-queries'
import { ApprovalStatus } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))

const fixtures = createRepositoryFixtures('seo-queries')
const { db } = fixtures

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let author: { id: string }
let bannedAuthor: { id: string }

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  ;[author, bannedAuthor] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
  await db.userBan.create({ data: { userId: bannedAuthor.id, reason: 'Spam' } })
})

afterAll(fixtures.cleanup)

const kinds = [
  {
    kind: 'handheld' as const,
    async createReport(authorId: string, status: ApprovalStatus, isErotic = false) {
      const [game, device] = await Promise.all([
        fixtures.createGame({ isErotic }),
        fixtures.createDevice(),
      ])
      return fixtures.createListing(
        catalog,
        { gameId: game.id, deviceId: device.id },
        { authorId, status },
      )
    },
  },
  {
    kind: 'pc' as const,
    async createReport(authorId: string, status: ApprovalStatus, isErotic = false) {
      const [game, cpu] = await Promise.all([
        fixtures.createGame({ isErotic }),
        fixtures.createCpu(),
      ])
      return fixtures.createPcListing(
        catalog,
        { gameId: game.id, cpuId: cpu.id },
        { authorId, status },
      )
    },
  },
]

describe.each(kinds)('$kind report SEO queries', (report) => {
  async function sitemapIds() {
    return new Set(
      (await getApprovedReportsForSitemap(report.kind, 10_000)).map((entry) => entry.id),
    )
  }

  it('shows an approved report to search engines and in the sitemap', async () => {
    const { id } = await report.createReport(author.id, ApprovalStatus.APPROVED)

    expect(await getReportForSEO(report.kind, id)).toMatchObject({ id })
    expect(await sitemapIds()).toContain(id)
  })

  it.each([ApprovalStatus.PENDING, ApprovalStatus.REJECTED])(
    'hides a %s report from search engines and the sitemap',
    async (status) => {
      const { id } = await report.createReport(author.id, status)

      expect(await getReportForSEO(report.kind, id)).toBeNull()
      expect(await sitemapIds()).not.toContain(id)
    },
  )

  it('hides an approved report by a banned author from search engines and the sitemap', async () => {
    const { id } = await report.createReport(bannedAuthor.id, ApprovalStatus.APPROVED)

    expect(await getReportForSEO(report.kind, id)).toBeNull()
    expect(await sitemapIds()).not.toContain(id)
  })

  it('keeps the title and box art of an adult game out of the preview and the sitemap', async () => {
    const { id } = await report.createReport(author.id, ApprovalStatus.APPROVED, true)

    expect(await getReportForSEO(report.kind, id)).toMatchObject({
      id,
      game: { title: 'Adult game', imageUrl: null },
    })
    expect(await sitemapIds()).not.toContain(id)
  })
})

describe('game SEO queries', () => {
  it('shows a game with its title and box art', async () => {
    const game = await fixtures.createGame({ imageUrl: 'https://example.invalid/box.png' })

    expect(await getGameForSEO(game.id)).toMatchObject({
      title: game.title,
      imageUrl: 'https://example.invalid/box.png',
    })
    expect((await getApprovedGamesForSitemap(100_000)).map((entry) => entry.id)).toContain(game.id)
  })

  it('keeps the title and box art of an adult game out of the preview and the sitemap', async () => {
    const game = await fixtures.createGame({
      isErotic: true,
      imageUrl: 'https://example.invalid/box.png',
      boxartUrl: 'https://example.invalid/box.png',
      bannerUrl: 'https://example.invalid/banner.png',
    })

    expect(await getGameForSEO(game.id)).toMatchObject({
      title: 'Adult game',
      imageUrl: null,
      boxartUrl: null,
      bannerUrl: null,
    })
    expect((await getApprovedGamesForSitemap(100_000)).map((entry) => entry.id)).not.toContain(
      game.id,
    )
  })
})
