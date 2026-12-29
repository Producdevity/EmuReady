import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { UserRepository } from '@/features/users/server/user.repository'
import { Prisma, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('admin-user-list')
const { db, prefix } = fixtures
const voteSearch = `${prefix} votes`
const repository = new UserRepository(db)

let handheldOnly: { id: string }
let pcOnly: { id: string }
let both: { id: string }
let none: { id: string }
let reportsHandheld: { id: string }
let reportsPc: { id: string }
let reportsMixed: { id: string }
let reportsNone: { id: string }

beforeAll(async () => {
  const catalog = await fixtures.createReportCatalog()
  const system = await fixtures.createSystem()
  const game = await fixtures.createGame({ systemId: system.id })
  const device = await fixtures.createDevice()
  const cpu = await fixtures.createCpu()
  const handheldReports = await Promise.all(
    [1, 2, 3].map(() => fixtures.createListing(catalog, { gameId: game.id, deviceId: device.id })),
  )
  const pcReports = await Promise.all(
    [1, 2, 3, 4].map(() => fixtures.createPcListing(catalog, { gameId: game.id, cpuId: cpu.id })),
  )

  handheldOnly = await fixtures.createUser({ name: `${prefix} votes handheld` })
  pcOnly = await fixtures.createUser({ name: `${prefix} votes pc` })
  both = await fixtures.createUser({ name: `${prefix} votes both` })
  none = await fixtures.createUser({ name: `${prefix} votes none` })

  await db.vote.createMany({
    data: [
      ...handheldReports.map((report) => ({
        userId: handheldOnly.id,
        listingId: report.id,
        value: true,
      })),
      { userId: both.id, listingId: handheldReports[0].id, value: false },
      { userId: both.id, listingId: handheldReports[1].id, value: true },
    ],
  })
  await db.pcListingVote.createMany({
    data: [
      ...pcReports.map((report) => ({ userId: pcOnly.id, pcListingId: report.id, value: true })),
      { userId: both.id, pcListingId: pcReports[0].id, value: true },
      { userId: both.id, pcListingId: pcReports[1].id, value: false },
    ],
  })

  reportsHandheld = await fixtures.createUser({ name: `${prefix} authors handheld` })
  reportsPc = await fixtures.createUser({ name: `${prefix} authors pc` })
  reportsMixed = await fixtures.createUser({ name: `${prefix} authors mixed` })
  reportsNone = await fixtures.createUser({ name: `${prefix} authors none` })

  const authored = async (handheld: number, pc: number, authorId: string) => {
    const handheldIds = await Promise.all(
      Array.from({ length: handheld }, () =>
        fixtures.createListing(catalog, { gameId: game.id, deviceId: device.id }, { authorId }),
      ),
    )
    const pcIds = await Promise.all(
      Array.from({ length: pc }, () =>
        fixtures.createPcListing(catalog, { gameId: game.id, cpuId: cpu.id }, { authorId }),
      ),
    )
    return { handheldIds, pcIds }
  }
  const handheldAuthor = await authored(2, 0, reportsHandheld.id)
  const pcAuthor = await authored(0, 3, reportsPc.id)
  const mixedAuthor = await authored(1, 3, reportsMixed.id)

  await fixtures.createComment(handheldAuthor.handheldIds[0].id, reportsHandheld.id)
  await Promise.all(
    pcAuthor.pcIds.map((report) => fixtures.createPcComment(report.id, reportsPc.id)),
  )
  await fixtures.createComment(mixedAuthor.handheldIds[0].id, reportsMixed.id)
  await fixtures.createPcComment(mixedAuthor.pcIds[0].id, reportsMixed.id)
})

afterAll(fixtures.cleanup)

function listByVotes(sortDirection: Prisma.SortOrder, search = voteSearch, page = 1, limit = 10) {
  return repository.listAdmin({ search, sortField: 'votesCount', sortDirection, page, limit })
}

describe('admin user list', () => {
  it('counts Handheld and PC Report votes together', async () => {
    const result = await repository.listAdmin({ search: voteSearch, page: 1, limit: 10 })

    const votes = new Map(result.users.map((user) => [user.id, user._count.votes]))
    expect(votes.get(handheldOnly.id)).toBe(3)
    expect(votes.get(pcOnly.id)).toBe(4)
    expect(votes.get(both.id)).toBe(4)
    expect(votes.get(none.id)).toBe(0)
  })

  it('sorts by the combined vote count in both directions', async () => {
    const descending = await listByVotes(Prisma.SortOrder.desc)
    const ascending = await listByVotes(Prisma.SortOrder.asc)

    expect(descending.users.map((user) => user._count.votes)).toEqual([4, 4, 3, 0])
    expect(descending.users.slice(2).map((user) => user.id)).toEqual([handheldOnly.id, none.id])
    expect(ascending.users.slice(0, 2).map((user) => user.id)).toEqual([none.id, handheldOnly.id])
    expect(ascending.users.map((user) => user._count.votes)).toEqual([0, 3, 4, 4])
    expect(descending.pagination.total).toBe(4)
  })

  it('pages the vote-sorted list and applies the search', async () => {
    const firstPage = await listByVotes(Prisma.SortOrder.asc, voteSearch, 1, 2)
    const secondPage = await listByVotes(Prisma.SortOrder.asc, voteSearch, 2, 2)
    const searched = await listByVotes(Prisma.SortOrder.desc, `${voteSearch} pc`)

    expect(firstPage.users.map((user) => user.id)).toEqual([none.id, handheldOnly.id])
    expect(secondPage.users.map((user) => user._count.votes)).toEqual([4, 4])
    expect(searched.users.map((user) => user.id)).toEqual([pcOnly.id])
    expect(searched.pagination.total).toBe(1)
  })
})

describe('admin user list search when sorted by activity', () => {
  it.each(['votesCount', 'listingsCount', 'commentsCount'] as const)(
    'matches %, _ and \\ literally when sorting by %s',
    async (sortField) => {
      const name = `${prefix} ${sortField}`
      const literal = await fixtures.createUser({ name: `${name} lit_x%y` })
      await fixtures.createUser({ name: `${name} litax%y` })
      await fixtures.createUser({ name: `${name} litaxzy` })

      const result = await repository.listAdmin({
        search: `${name} lit_x%y`,
        sortField,
        sortDirection: Prisma.SortOrder.desc,
        page: 1,
        limit: 10,
      })
      const trailingEscape = await repository.listAdmin({
        search: `${name} lit\\`,
        sortField,
        page: 1,
        limit: 10,
      })

      expect(result.users.map((user) => user.id)).toEqual([literal.id])
      expect(result.pagination.total).toBe(1)
      expect(trailingEscape.users).toEqual([])
    },
  )
})

describe('admin user list report and comment counts', () => {
  const authorSearch = `${prefix} authors`

  it('counts Handheld and PC Reports and comments together', async () => {
    const result = await repository.listAdmin({ search: authorSearch, page: 1, limit: 10 })

    const counts = new Map(
      result.users.map((user) => [user.id, [user._count.listings, user._count.comments]]),
    )
    expect(counts.get(reportsHandheld.id)).toEqual([2, 1])
    expect(counts.get(reportsPc.id)).toEqual([3, 3])
    expect(counts.get(reportsMixed.id)).toEqual([4, 2])
    expect(counts.get(reportsNone.id)).toEqual([0, 0])
  })

  it.each([
    ['listingsCount', [4, 3, 2, 0], 'listings'],
    ['commentsCount', [3, 2, 1, 0], 'comments'],
  ] as const)('sorts by the combined %s in both directions', async (sortField, expected, key) => {
    const list = (sortDirection: Prisma.SortOrder) =>
      repository.listAdmin({ search: authorSearch, sortField, sortDirection, page: 1, limit: 10 })

    const descending = await list(Prisma.SortOrder.desc)
    const ascending = await list(Prisma.SortOrder.asc)

    expect(descending.users.map((user) => user._count[key])).toEqual(expected)
    expect(ascending.users.map((user) => user._count[key])).toEqual([...expected].reverse())
    expect(descending.pagination.total).toBe(4)
  })

  it('pages the report-sorted list', async () => {
    const result = await repository.listAdmin({
      search: authorSearch,
      sortField: 'listingsCount',
      sortDirection: Prisma.SortOrder.desc,
      page: 2,
      limit: 2,
    })

    expect(result.users.map((user) => user.id)).toEqual([reportsHandheld.id, reportsNone.id])
  })
})

describe('admin user list filters', () => {
  const search = `${prefix} filters`
  let author: { id: string }
  let banned: { id: string }
  let formerlyBanned: { id: string }

  beforeAll(async () => {
    author = await fixtures.createUser({ name: `${search} author`, role: Role.AUTHOR })
    banned = await fixtures.createUser({ name: `${search} banned` })
    formerlyBanned = await fixtures.createUser({ name: `${search} expired` })
    await db.userBan.createMany({
      data: [
        { userId: banned.id, reason: 'Spam' },
        { userId: formerlyBanned.id, reason: 'Spam', expiresAt: new Date(Date.now() - 1000) },
      ],
    })
  })

  // The list is read with Prisma for one sort and with SQL for the other.
  describe.each(['name', 'votesCount'] as const)('sorted by %s', (sortField) => {
    const list = (filters: { role?: Role; isBanned?: boolean }) =>
      repository.listAdmin({ search, sortField, page: 1, limit: 10, ...filters })
    const idsOf = (result: Awaited<ReturnType<typeof list>>) =>
      new Set(result.users.map((user) => user.id))

    it('filters by role', async () => {
      const result = await list({ role: Role.AUTHOR })

      expect(idsOf(result)).toEqual(new Set([author.id]))
      expect(result.pagination.total).toBe(1)
    })

    it('filters by an active ban and says who has one', async () => {
      const withBan = await list({ isBanned: true })
      const withoutBan = await list({ isBanned: false })

      expect(idsOf(withBan)).toEqual(new Set([banned.id]))
      expect(withBan.users[0]?.isBanned).toBe(true)
      expect(idsOf(withoutBan)).toEqual(new Set([author.id, formerlyBanned.id]))
      expect(withoutBan.users.every((user) => !user.isBanned)).toBe(true)
    })

    it('finds a user by the ID', async () => {
      const result = await repository.listAdmin({
        search: ` ${banned.id} `,
        sortField,
        page: 1,
        limit: 10,
      })

      expect(idsOf(result)).toEqual(new Set([banned.id]))
    })
  })
})
