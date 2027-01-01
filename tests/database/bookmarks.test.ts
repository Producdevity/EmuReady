import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { BookmarkRepository } from '@/features/bookmarks/server/bookmark.repository'
import { GetReportBookmarksSchema } from '@/features/bookmarks/shared/bookmark.schemas'
import { ApprovalStatus } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('bookmarks')
const { db } = fixtures
const repository = new BookmarkRepository(db)

type ReportOptions = {
  gameId?: string
  authorId?: string
  catalog?: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
  status?: ApprovalStatus
  successRate?: number
}

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
})

afterAll(fixtures.cleanup)

const kinds = [
  {
    kind: 'Handheld Report',
    reportType: 'handheld' as const,
    countKey: 'listingBookmarks' as const,
    async save(userId: string, options: ReportOptions = {}, savedAt?: Date) {
      const gameId = options.gameId ?? (await fixtures.createGame()).id
      const soc = await fixtures.createSoc()
      const device = await fixtures.createDevice({ socId: soc.id })
      const { catalog: chosen = catalog, ...report } = options
      const { id } = await fixtures.createListing(chosen, { gameId, deviceId: device.id }, report)
      await db.listingBookmark.create({ data: { userId, listingId: id, createdAt: savedAt } })
      return { id, gameId, hardware: [{ deviceIds: [device.id] }, { socIds: [soc.id] }] }
    },
    async list(userId: string, input: object = {}) {
      const result = await repository.listHandheld(
        GetReportBookmarksSchema.parse({ userId, ...input }),
        {
          requestingUserId: userId,
        },
      )
      if (result.visibility === 'hidden') return { total: null, ids: [] }
      return {
        total: result.pagination.total,
        ids: result.items.map((item) => item.listing.id),
      }
    },
  },
  {
    kind: 'PC Report',
    reportType: 'pc' as const,
    countKey: 'pcListingBookmarks' as const,
    async save(userId: string, options: ReportOptions = {}, savedAt?: Date) {
      const gameId = options.gameId ?? (await fixtures.createGame()).id
      const cpu = await fixtures.createCpu()
      const gpu = await db.gpu.create({
        data: { brandId: cpu.brandId, modelName: fixtures.nextName('gpu') },
      })
      const { catalog: chosen = catalog, ...report } = options
      const memorySize = 100 + (await db.pcListingBookmark.count({ where: { userId } }))
      const { id } = await fixtures.createPcListing(
        chosen,
        { gameId, cpuId: cpu.id },
        { ...report, gpuId: gpu.id, memorySize },
      )
      await db.pcListingBookmark.create({ data: { userId, pcListingId: id, createdAt: savedAt } })
      const hardware = [
        { cpuIds: [cpu.id] },
        { gpuIds: [gpu.id] },
        { memoryMin: memorySize, memoryMax: memorySize },
      ]
      return { id, gameId, hardware }
    },
    async list(userId: string, input: object = {}) {
      const result = await repository.listPc(GetReportBookmarksSchema.parse({ userId, ...input }), {
        requestingUserId: userId,
      })
      if (result.visibility === 'hidden') return { total: null, ids: [] }
      return {
        total: result.pagination.total,
        ids: result.items.map((item) => item.pcListing.id),
      }
    },
  },
]

describe.each(kinds)('saved $kind list', (kind) => {
  const { countKey } = kind
  async function savedCount(userId: string) {
    const counts = await repository.counts(userId, { requestingUserId: userId })
    return counts.visibility === 'visible' ? counts.counts[countKey] : null
  }

  it('lists and counts only approved reports of approved games by authors who are not blocked', async () => {
    const [user, author, blocked] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    await db.userBlock.create({ data: { blockerId: blocked.id, blockedId: user.id } })
    const pendingGame = await fixtures.createGame({ status: ApprovalStatus.PENDING })
    const shown = await kind.save(user.id, { authorId: author.id })
    await kind.save(user.id, { status: ApprovalStatus.PENDING })
    await kind.save(user.id, { gameId: pendingGame.id })
    await kind.save(user.id, { authorId: blocked.id })

    expect(await kind.list(user.id)).toEqual({ ids: [shown.id], total: 1 })
    expect(await savedCount(user.id)).toBe(1)
  })

  it('leaves out reports of banned authors, but keeps those of deleted accounts', async () => {
    const [user, banned] = [await fixtures.createUser(), await fixtures.createUser()]
    await db.userBan.create({
      data: { userId: banned.id, bannedById: user.id, reason: 'Spam', isActive: true },
    })
    const orphaned = await kind.save(user.id)
    const where = { where: { id: orphaned.id }, data: { authorId: null } }
    if (kind.reportType === 'pc') await db.pcListing.update(where)
    else await db.listing.update(where)
    await kind.save(user.id, { authorId: banned.id })

    expect(await kind.list(user.id)).toEqual({ ids: [orphaned.id], total: 1 })
    expect(await savedCount(user.id)).toBe(1)
  })

  it('saves an approved report once, reports its status and removes it', async () => {
    const { reportType } = kind
    const [owner, user] = [await fixtures.createUser(), await fixtures.createUser()]
    const { id } = await kind.save(owner.id)
    const other = await kind.save(owner.id)

    await repository.bookmark(reportType, user.id, id)
    await repository.bookmark(reportType, user.id, id)

    expect(await savedCount(user.id)).toBe(1)
    expect(await repository.isBookmarked(reportType, user.id, id)).toBe(true)
    expect(await repository.bulkStatuses(reportType, user.id, [id, other.id])).toEqual({
      [id]: true,
      [other.id]: false,
    })

    await repository.unbookmark(reportType, user.id, id)
    expect(await repository.isBookmarked(reportType, user.id, id)).toBe(false)
    expect(await repository.isBookmarked(reportType, owner.id, id)).toBe(true)
  })

  it('refuses to save a pending or missing report', async () => {
    const user = await fixtures.createUser()
    const pending = await kind.save(user.id, { status: ApprovalStatus.PENDING })
    const reader = await fixtures.createUser()

    await expect(repository.bookmark(kind.reportType, reader.id, pending.id)).rejects.toMatchObject(
      { kind: 'BAD_REQUEST' },
    )
    await expect(repository.bookmark(kind.reportType, reader.id, reader.id)).rejects.toMatchObject({
      kind: 'NOT_FOUND',
    })
  })

  it('narrows the list by every filter', async () => {
    const user = await fixtures.createUser()
    const otherCatalog = await fixtures.createReportCatalog()
    const wanted = await kind.save(user.id, { catalog: otherCatalog })
    await kind.save(user.id)
    const game = await db.game.update({
      where: { id: wanted.gameId },
      data: { title: "Assassin's Creed" },
    })
    const filters = [
      { search: 'ASSASSINS CREED' },
      { systemIds: [game.systemId] },
      { emulatorIds: [otherCatalog.emulator.id] },
      { performanceIds: [otherCatalog.performance.id] },
      ...wanted.hardware,
    ]

    for (const filter of filters) {
      expect(await kind.list(user.id, filter), JSON.stringify(filter)).toEqual({
        ids: [wanted.id],
        total: 1,
      })
    }
    expect(await kind.list(user.id, { search: '!!!' })).toEqual({ ids: [], total: 0 })
  })

  it('sorts by every field and keeps the total on a later page', async () => {
    const user = await fixtures.createUser()
    const worse = await fixtures.createReportCatalog()
    await db.performanceScale.update({ where: { id: worse.performance.id }, data: { rank: 5 } })
    const gameA = await fixtures.createGame({ title: `A ${fixtures.nextName('game')}` })
    const gameB = await fixtures.createGame({ title: `B ${fixtures.nextName('game')}` })
    const first = await kind.save(
      user.id,
      { gameId: gameA.id, successRate: 0.1 },
      new Date('2026-01-01T00:00:00Z'),
    )
    const second = await kind.save(
      user.id,
      { gameId: gameB.id, successRate: 0.9, catalog: worse },
      new Date('2026-02-01T00:00:00Z'),
    )

    for (const sortField of ['savedAt', 'title', 'performance', 'successRate']) {
      const ascending = await kind.list(user.id, { sortField, sortDirection: 'asc' })
      expect(ascending.ids, sortField).toEqual([first.id, second.id])
      const descending = await kind.list(user.id, { sortField, sortDirection: 'desc' })
      expect(descending.ids, sortField).toEqual([second.id, first.id])
    }
    expect(await kind.list(user.id, { page: 2, limit: 1 })).toEqual({ ids: [first.id], total: 2 })
  })
})
