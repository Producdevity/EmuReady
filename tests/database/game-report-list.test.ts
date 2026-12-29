import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { createReportBrowseRouter } from '@/features/reports/browse/server/report-browse.router'
import { ReportFiltersSchema } from '@/features/reports/browse/shared/report-filters.schemas'
import { createGameReportsRouter } from '@/features/reports/game-reports/server/game-reports.router'
import { gameAnswers, gameReportFacets, reportBrowsing } from '@/server/api/reports-composition'
import { createTRPCRouter } from '@/server/api/trpc'
import { ApprovalStatus, PcOs, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('game-report-list')
const db = fixtures.db
const router = createTRPCRouter({
  browse: createReportBrowseRouter(reportBrowsing),
  game: createGameReportsRouter(gameReportFacets, gameAnswers),
})

type Caller = ReturnType<typeof router.createCaller>

function callerFor(user: User | null, showNsfw = false): Caller {
  return router.createCaller({
    prisma: db,
    headers: new Headers(),
    session: user ? { user: { ...user, permissions: [], showNsfw } } : null,
  })
}

let gameId: string
let eroticGameId: string
let deviceId: string
let otherDeviceId: string
let cpuId: string
let otherCpuId: string
let anonymous: Caller
let member: Caller
let moderator: Caller

const handheld: Record<
  'oldest' | 'newest' | 'otherDevice' | 'pending' | 'blocked' | 'banned',
  string
> = { oldest: '', newest: '', otherDevice: '', pending: '', blocked: '', banned: '' }
const pc: Record<'linux' | 'windows' | 'otherCpu' | 'pending' | 'banned', string> = {
  linux: '',
  windows: '',
  otherCpu: '',
  pending: '',
  banned: '',
}

type ListOptions = Omit<Parameters<Caller['browse']['reports']>[0], 'filters'>

function list(caller: Caller, type: 'handheld' | 'pc', filters: object, options?: ListOptions) {
  return caller.browse.reports({
    filters: ReportFiltersSchema.parse({ type, ...filters }),
    ...options,
  })
}

function ids(records: { id: string }[]) {
  return records.map((record) => record.id)
}

beforeAll(async () => {
  const author = await fixtures.createUser()
  const blockedAuthor = await fixtures.createUser()
  const bannedAuthor = await fixtures.createUser()
  const viewer = await fixtures.createUser()
  const moderatorUser = await fixtures.createUser({ role: Role.MODERATOR })
  await db.userBan.create({
    data: { userId: bannedAuthor.id, bannedById: moderatorUser.id, reason: 'test' },
  })

  await db.userBlock.create({ data: { blockerId: viewer.id, blockedId: blockedAuthor.id } })
  anonymous = callerFor(null)
  member = callerFor(viewer, true)
  moderator = callerFor(moderatorUser)

  const catalog = await fixtures.createReportCatalog()
  gameId = (await fixtures.createGame()).id
  eroticGameId = (await fixtures.createGame({ isErotic: true })).id
  deviceId = (await fixtures.createDevice()).id
  otherDeviceId = (await fixtures.createDevice()).id
  cpuId = (await fixtures.createCpu()).id
  otherCpuId = (await fixtures.createCpu()).id

  const createHandheld = (
    options: Parameters<typeof fixtures.createListing>[2],
    device = deviceId,
  ) =>
    fixtures.createListing(
      catalog,
      { gameId, deviceId: device },
      { authorId: author.id, ...options },
    )
  const createPc = (options: Parameters<typeof fixtures.createPcListing>[2], cpu = cpuId) =>
    fixtures.createPcListing(catalog, { gameId, cpuId: cpu }, { authorId: author.id, ...options })

  handheld.oldest = (
    await createHandheld({ createdAt: new Date('2026-01-01T00:00:00Z'), successRate: 0.9 })
  ).id
  handheld.newest = (
    await createHandheld({ createdAt: new Date('2026-06-01T00:00:00Z'), successRate: 0.1 })
  ).id
  handheld.otherDevice = (await createHandheld({}, otherDeviceId)).id
  handheld.pending = (await createHandheld({ status: ApprovalStatus.PENDING })).id
  handheld.blocked = (await createHandheld({ authorId: blockedAuthor.id })).id
  handheld.banned = (await createHandheld({ authorId: bannedAuthor.id })).id
  await fixtures.createListing(catalog, { gameId: eroticGameId, deviceId }, { authorId: author.id })

  pc.linux = (await createPc({ os: PcOs.LINUX })).id
  pc.windows = (await createPc({ os: PcOs.WINDOWS })).id
  pc.otherCpu = (await createPc({ os: PcOs.LINUX }, otherCpuId)).id
  pc.pending = (await createPc({ status: ApprovalStatus.PENDING })).id
  pc.banned = (await createPc({ authorId: bannedAuthor.id })).id
})

afterAll(async () => {
  await db.userBan.deleteMany({ where: { user: { clerkId: { startsWith: fixtures.prefix } } } })
  await fixtures.cleanup()
})

describe('game page Handheld Reports', () => {
  it('sorts by performance with the best rating first', async () => {
    const game = await fixtures.createGame()
    const author = await fixtures.createUser()
    const byRank = new Map<number, string>()
    for (const rank of [3, 1, 2]) {
      const catalog = await fixtures.createReportCatalog()
      await db.performanceScale.update({ where: { id: catalog.performance.id }, data: { rank } })
      const target = { gameId: game.id, deviceId }
      const report = await fixtures.createListing(catalog, target, { authorId: author.id })
      byRank.set(rank, report.id)
    }

    const page = await list(
      anonymous,
      'handheld',
      { gameId: game.id },
      { sort: 'rating', sortDirection: 'asc' },
    )

    expect(ids(page.reports)).toEqual([1, 2, 3].map((rank) => byRank.get(rank)))
  })

  it('returns the votes, comments and author of a report', async () => {
    const game = await fixtures.createGame()
    const [author, reader] = [await fixtures.createUser(), await fixtures.createUser()]
    const catalog = await fixtures.createReportCatalog()
    await db.verifiedDeveloper.create({
      data: { userId: author.id, emulatorId: catalog.emulator.id },
    })
    const report = await fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId },
      { authorId: author.id, upvoteCount: 9, downvoteCount: 1, voteCount: 10 },
    )
    await fixtures.createComment(report.id, reader.id)
    const deleted = await fixtures.createComment(report.id, reader.id)
    await db.comment.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } })

    const { reports } = await list(anonymous, 'handheld', { gameId: game.id })

    expect(reports).toMatchObject([
      {
        id: report.id,
        author: { id: author.id, name: author.name, isBanned: false },
        totalVotes: 10,
        upVotes: 9,
        _count: { comments: 1 },
      },
    ])
  })

  it('shows only approved reports, even to moderators', async () => {
    const result = await list(moderator, 'handheld', { gameId })

    expect(ids(result.reports)).not.toContain(handheld.pending)
    expect(result.pagination.total).toBe(5)
  })

  it('hides blocked authors from the viewer', async () => {
    const result = await list(member, 'handheld', { gameId })

    expect(ids(result.reports)).not.toContain(handheld.blocked)
  })

  it('hides banned authors from everyone but moderators', async () => {
    const visitor = await list(anonymous, 'handheld', { gameId })
    const reviewer = await list(moderator, 'handheld', { gameId })

    expect(ids(visitor.reports)).not.toContain(handheld.banned)
    expect(ids(reviewer.reports)).toContain(handheld.banned)
  })

  it('filters by device and counts the same matches it pages', async () => {
    const result = await list(anonymous, 'handheld', { gameId, deviceIds: [otherDeviceId] })

    expect(ids(result.reports)).toEqual([handheld.otherDevice])
    expect(result.pagination.total).toBe(1)
  })

  it('pages without overlap in the requested order', async () => {
    const filters = { gameId, deviceIds: [deviceId] }
    const byVotes = { sort: 'helpful', sortDirection: 'desc', limit: 1 } as const
    const first = await list(member, 'handheld', filters, { ...byVotes, page: 1 })
    const second = await list(member, 'handheld', filters, { ...byVotes, page: 2 })

    expect(ids(first.reports)).toEqual([handheld.oldest])
    expect(ids(second.reports)).not.toEqual(ids(first.reports))
    expect(first.pagination.total).toBe(second.pagination.total)
  })

  it('leaves out erotic games for viewers who hide them', async () => {
    const hidden = await list(anonymous, 'handheld', { gameId: eroticGameId })
    const shown = await list(member, 'handheld', { gameId: eroticGameId })

    expect(hidden.pagination.total).toBe(0)
    expect(shown.pagination.total).toBe(1)
  })

  it('counts facets over the visible reports only', async () => {
    const { handheld: facets } = await member.game.facets({ gameId })

    expect(facets.total).toBe(3)
    expect(new Set(facets.devices.map((device) => device.id))).toEqual(
      new Set([deviceId, otherDeviceId]),
    )
  })
})

describe('game page PC Reports', () => {
  it('shows the reports of Windows games, which other PC Report lists leave out', async () => {
    const windows = await db.system.upsert({
      where: { key: 'microsoft_windows' },
      create: { name: fixtures.nextName('system'), key: 'microsoft_windows' },
      update: {},
    })
    const game = await fixtures.createGame({ systemId: windows.id })
    onTestFinished(async () => {
      await db.pcListing.deleteMany({ where: { gameId: game.id } })
      await db.game.delete({ where: { id: game.id } })
    })
    const catalog = await fixtures.createReportCatalog()
    const report = await fixtures.createPcListing(catalog, { gameId: game.id, cpuId })

    expect(ids((await list(anonymous, 'pc', { gameId: game.id })).reports)).toEqual([report.id])
    expect((await anonymous.game.facets({ gameId: game.id })).pc.total).toBe(1)
  })

  it('filters by CPU and OS', async () => {
    const result = await list(anonymous, 'pc', { gameId, cpuIds: [cpuId], os: [PcOs.LINUX] })

    expect(ids(result.reports)).toEqual([pc.linux])
    expect(result.pagination.total).toBe(1)
  })

  it('shows approved reports and hides banned authors from everyone but moderators', async () => {
    const visitor = await list(anonymous, 'pc', { gameId })
    const reviewer = await list(moderator, 'pc', { gameId })

    expect(ids(visitor.reports).sort()).toEqual([pc.linux, pc.windows, pc.otherCpu].sort())
    expect(ids(reviewer.reports)).toContain(pc.banned)
    expect(ids(reviewer.reports)).not.toContain(pc.pending)
  })

  it('counts facets over the visible reports only', async () => {
    const { pc: facets } = await anonymous.game.facets({ gameId })

    expect(facets.total).toBe(3)
  })
})
