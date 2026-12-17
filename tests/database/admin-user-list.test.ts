import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { UserRepository } from '@/features/users/server/user.repository'
import { Prisma } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('admin-user-list')
const { db, prefix } = fixtures
const repository = new UserRepository(db)

let handheldOnly: { id: string }
let pcOnly: { id: string }
let both: { id: string }
let none: { id: string }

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

  handheldOnly = await fixtures.createUser({ name: `${prefix} handheld` })
  pcOnly = await fixtures.createUser({ name: `${prefix} pc` })
  both = await fixtures.createUser({ name: `${prefix} both` })
  none = await fixtures.createUser({ name: `${prefix} none` })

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
})

afterAll(fixtures.cleanup)

function listByVotes(sortDirection: Prisma.SortOrder, search = prefix, page = 1, limit = 10) {
  return repository.listAdmin({ search, sortField: 'votesCount', sortDirection, page, limit })
}

describe('admin user list', () => {
  it('counts Handheld and PC Report votes together', async () => {
    const result = await repository.listAdmin({ search: prefix, page: 1, limit: 10 })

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
    const firstPage = await listByVotes(Prisma.SortOrder.asc, prefix, 1, 2)
    const secondPage = await listByVotes(Prisma.SortOrder.asc, prefix, 2, 2)
    const searched = await listByVotes(Prisma.SortOrder.desc, `${prefix} pc`)

    expect(firstPage.users.map((user) => user.id)).toEqual([none.id, handheldOnly.id])
    expect(secondPage.users.map((user) => user._count.votes)).toEqual([4, 4])
    expect(searched.users.map((user) => user.id)).toEqual([pcOnly.id])
    expect(searched.pagination.total).toBe(1)
  })
})
