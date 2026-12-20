import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { listingsRouter } from '@/server/api/routers/listings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-list')
const db = fixtures.db

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>

function context(user: User, permissions: string[] = []) {
  return {
    prisma: db,
    headers: new Headers(),
    session: {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions,
        showNsfw: false,
      },
    },
  }
}

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
})

afterAll(async () => {
  await fixtures.cleanup()
})

const kinds = [
  {
    kind: 'handheld',
    createHardware: async () => (await fixtures.createDevice()).id,
    createReport: async (hardwareId: string, authorId: string, status: ApprovalStatus) => {
      const game = await fixtures.createGame()
      const report = await fixtures.createListing(
        catalog,
        { gameId: game.id, deviceId: hardwareId },
        { authorId, status },
      )
      return report.id
    },
    listIds: async (user: User, permissions: string[], hardwareId: string) => {
      const page = await listingsRouter
        .createCaller(context(user, permissions))
        .get({ deviceIds: [hardwareId], limit: 50 })
      return page.listings.map((report) => report.id)
    },
  },
  {
    kind: 'pc',
    createHardware: async () => (await fixtures.createCpu()).id,
    createReport: async (hardwareId: string, authorId: string, status: ApprovalStatus) => {
      const game = await fixtures.createGame()
      const report = await fixtures.createPcListing(
        catalog,
        { gameId: game.id, cpuId: hardwareId },
        { authorId, status },
      )
      return report.id
    },
    listIds: async (user: User, permissions: string[], hardwareId: string) => {
      const page = await pcListingsRouter
        .createCaller(context(user, permissions))
        .get({ cpuIds: [hardwareId], limit: 50 })
      return page.pcListings.map((report) => report.id)
    },
  },
]

describe.each(kinds)('$kind report list', (kind) => {
  async function catalogOfReports() {
    const [author, bannedAuthor] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const hardwareId = await kind.createHardware()
    const [approved, pending, banned] = await Promise.all([
      kind.createReport(hardwareId, author.id, ApprovalStatus.APPROVED),
      kind.createReport(hardwareId, author.id, ApprovalStatus.PENDING),
      kind.createReport(hardwareId, bannedAuthor.id, ApprovalStatus.APPROVED),
    ])
    await db.userBan.create({ data: { userId: bannedAuthor.id, reason: 'Spam' } })
    return { hardwareId, approved, pending, banned }
  }

  it('shows members approved reports only, without banned authors', async () => {
    const reports = await catalogOfReports()
    const member = await fixtures.createUser()

    const ids = await kind.listIds(member, [], reports.hardwareId)

    expect(ids).toEqual([reports.approved])
  })

  it('shows anyone who may approve reports the pending ones and banned authors', async () => {
    const reports = await catalogOfReports()
    const approver = await fixtures.createUser({ role: Role.USER })

    const ids = await kind.listIds(approver, [PERMISSIONS.APPROVE_LISTINGS], reports.hardwareId)

    expect(ids).toEqual(expect.arrayContaining([reports.approved, reports.pending, reports.banned]))
  })
})
