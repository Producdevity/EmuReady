import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  getApprovedListingsForSitemap,
  getApprovedPcListingsForSitemap,
  getListingForSEO,
  getPcListingForSEO,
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
    kind: 'handheld',
    async createReport(authorId: string, status: ApprovalStatus) {
      const [game, device] = await Promise.all([fixtures.createGame(), fixtures.createDevice()])
      return fixtures.createListing(
        catalog,
        { gameId: game.id, deviceId: device.id },
        { authorId, status },
      )
    },
    detail: getListingForSEO,
    sitemap: getApprovedListingsForSitemap,
  },
  {
    kind: 'pc',
    async createReport(authorId: string, status: ApprovalStatus) {
      const [game, cpu] = await Promise.all([fixtures.createGame(), fixtures.createCpu()])
      return fixtures.createPcListing(
        catalog,
        { gameId: game.id, cpuId: cpu.id },
        { authorId, status },
      )
    },
    detail: getPcListingForSEO,
    sitemap: getApprovedPcListingsForSitemap,
  },
]

describe.each(kinds)('$kind report SEO queries', (report) => {
  async function sitemapIds() {
    return new Set((await report.sitemap(10_000)).map((entry) => entry.id))
  }

  it('shows an approved report to search engines and in the sitemap', async () => {
    const { id } = await report.createReport(author.id, ApprovalStatus.APPROVED)

    expect(await report.detail(id)).toMatchObject({ id })
    expect(await sitemapIds()).toContain(id)
  })

  it.each([ApprovalStatus.PENDING, ApprovalStatus.REJECTED])(
    'hides a %s report from search engines and the sitemap',
    async (status) => {
      const { id } = await report.createReport(author.id, status)

      expect(await report.detail(id)).toBeNull()
      expect(await sitemapIds()).not.toContain(id)
    },
  )

  it('hides an approved report by a banned author from search engines and the sitemap', async () => {
    const { id } = await report.createReport(bannedAuthor.id, ApprovalStatus.APPROVED)

    expect(await report.detail(id)).toBeNull()
    expect(await sitemapIds()).not.toContain(id)
  })
})
