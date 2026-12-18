import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { GameReportListRepository } from '@/features/reports/game-reports/server/game-report-list.repository'
import { type GameReportViewer } from '@/features/reports/game-reports/server/persistence/game-report-list.prisma'
import { ApprovalStatus, PcOs, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('game-report-list')
const db = fixtures.db
const repository = new GameReportListRepository(db)

let gameId: string
let eroticGameId: string
let deviceId: string
let otherDeviceId: string
let cpuId: string
let otherCpuId: string
let anonymous: GameReportViewer
let member: GameReportViewer
let moderator: GameReportViewer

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

function noHandheldFilters() {
  return { gameId, deviceIds: [], emulatorIds: [], performanceIds: [] }
}

function noPcFilters() {
  return {
    gameId,
    cpuIds: [],
    gpuIds: [],
    osList: [],
    emulatorIds: [],
    performanceIds: [],
  }
}

function page(sort: 'newest' | 'successRate' = 'newest') {
  return { sort, skip: 0, take: 50 } as const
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

  anonymous = { id: null, role: null, permissions: null, showNsfw: false, hiddenUserIds: [] }
  member = {
    id: viewer.id,
    role: Role.USER,
    permissions: [],
    showNsfw: true,
    hiddenUserIds: [blockedAuthor.id],
  }
  moderator = {
    id: moderatorUser.id,
    role: Role.MODERATOR,
    permissions: [],
    showNsfw: false,
    hiddenUserIds: [],
  }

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
  it('shows only approved reports, even to their author', async () => {
    const result = await repository.handheldPage({
      filters: noHandheldFilters(),
      viewer: moderator,
      ...page(),
    })

    expect(ids(result.records)).not.toContain(handheld.pending)
    expect(result.total).toBe(5)
  })

  it('hides blocked authors from the viewer', async () => {
    const result = await repository.handheldPage({
      filters: noHandheldFilters(),
      viewer: member,
      ...page(),
    })

    expect(ids(result.records)).not.toContain(handheld.blocked)
  })

  it('hides banned authors from everyone but moderators', async () => {
    const visitor = await repository.handheldPage({
      filters: noHandheldFilters(),
      viewer: anonymous,
      ...page(),
    })
    const reviewer = await repository.handheldPage({
      filters: noHandheldFilters(),
      viewer: moderator,
      ...page(),
    })

    expect(ids(visitor.records)).not.toContain(handheld.banned)
    expect(ids(reviewer.records)).toContain(handheld.banned)
  })

  it('filters by device and counts the same matches it pages', async () => {
    const result = await repository.handheldPage({
      filters: { ...noHandheldFilters(), deviceIds: [otherDeviceId] },
      viewer: anonymous,
      ...page(),
    })

    expect(ids(result.records)).toEqual([handheld.otherDevice])
    expect(result.total).toBe(1)
  })

  it('pages without overlap in the requested order', async () => {
    const filters = { ...noHandheldFilters(), deviceIds: [deviceId] }
    const first = await repository.handheldPage({
      filters,
      viewer: member,
      sort: 'successRate',
      skip: 0,
      take: 1,
    })
    const second = await repository.handheldPage({
      filters,
      viewer: member,
      sort: 'successRate',
      skip: 1,
      take: 1,
    })

    expect(ids(first.records)).toEqual([handheld.oldest])
    expect(ids(second.records)).not.toEqual(ids(first.records))
    expect(first.total).toBe(second.total)
  })

  it('leaves out erotic games for viewers who hide them', async () => {
    const hidden = await repository.handheldPage({
      filters: { ...noHandheldFilters(), gameId: eroticGameId },
      viewer: anonymous,
      ...page(),
    })
    const shown = await repository.handheldPage({
      filters: { ...noHandheldFilters(), gameId: eroticGameId },
      viewer: member,
      ...page(),
    })

    expect(hidden.total).toBe(0)
    expect(shown.total).toBe(1)
  })

  it('counts facets over the visible reports only', async () => {
    const groups = await repository.handheldFacetGroups(gameId, member)
    const total = groups.reduce((sum, group) => sum + group._count._all, 0)

    expect(total).toBe(3)
    expect(new Set(groups.map((group) => group.deviceId))).toEqual(
      new Set([deviceId, otherDeviceId]),
    )
  })
})

describe('game page PC Reports', () => {
  it('filters by CPU and OS', async () => {
    const result = await repository.pcPage({
      filters: { ...noPcFilters(), cpuIds: [cpuId], osList: [PcOs.LINUX] },
      viewer: anonymous,
      ...page(),
    })

    expect(ids(result.records)).toEqual([pc.linux])
    expect(result.total).toBe(1)
  })

  it('shows approved reports and hides banned authors from everyone but moderators', async () => {
    const visitor = await repository.pcPage({
      filters: noPcFilters(),
      viewer: anonymous,
      ...page(),
    })
    const reviewer = await repository.pcPage({
      filters: noPcFilters(),
      viewer: moderator,
      ...page(),
    })

    expect(ids(visitor.records).sort()).toEqual([pc.linux, pc.windows, pc.otherCpu].sort())
    expect(ids(reviewer.records)).toContain(pc.banned)
    expect(ids(reviewer.records)).not.toContain(pc.pending)
  })

  it('counts facets over the visible reports only', async () => {
    const groups = await repository.pcFacetGroups(gameId, anonymous)
    const total = groups.reduce((sum, group) => sum + group._count._all, 0)

    expect(total).toBe(3)
    expect(new Set(groups.map((group) => group.os))).toEqual(new Set([PcOs.LINUX, PcOs.WINDOWS]))
  })
})
