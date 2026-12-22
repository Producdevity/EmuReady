import { afterAll, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { reportLists } from '@/server/api/reports-composition'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { ApprovalStatus, CustomFieldType, PcOs, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('mobile-report-lists')
const { db } = fixtures

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let deviceId: string
let cpuId: string

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  deviceId = (await fixtures.createDevice()).id
  cpuId = (await fixtures.createCpu()).id
})

afterAll(fixtures.cleanup)

function context(user: User | null, showNsfw = false) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user?.id ?? null,
    session: user ? { user: { ...user, permissions: [], showNsfw } } : null,
  }
}

function handheld(user: User | null = null, showNsfw = false) {
  return mobileListingsRouter.createCaller(context(user, showNsfw))
}

function pc(user: User | null = null, showNsfw = false) {
  return mobilePcListingsRouter.createCaller(context(user, showNsfw))
}

interface ReportOptions {
  authorId: string
  status?: ApprovalStatus
  createdAt?: Date
}

function idsOf(reports: { id: string }[]) {
  return reports.map((report) => report.id)
}

const lists = [
  {
    route: 'listings.get',
    create: createHandheld,
    ids: async (gameId: string, viewer: User | null, showNsfw?: boolean) =>
      idsOf((await handheld(viewer, showNsfw).get({ gameIds: [gameId] })).listings),
    showsOwnPending: false,
    showsWindowsGames: true,
  },
  {
    route: 'listings.getListings',
    create: createHandheld,
    ids: async (gameId: string, viewer: User | null, showNsfw?: boolean) =>
      idsOf((await handheld(viewer, showNsfw).getListings({ gameIds: [gameId] })).listings),
    showsOwnPending: false,
    showsWindowsGames: true,
  },
  {
    route: 'listings.byGame',
    create: createHandheld,
    ids: async (gameId: string, viewer: User | null, showNsfw?: boolean) =>
      idsOf((await handheld(viewer, showNsfw).byGame({ gameId })).listings),
    showsOwnPending: true,
    showsWindowsGames: true,
  },
  {
    route: 'listings.byGamePaged',
    create: createHandheld,
    ids: async (gameId: string, viewer: User | null, showNsfw?: boolean) =>
      idsOf((await handheld(viewer, showNsfw).byGamePaged({ gameId })).items),
    showsOwnPending: true,
    showsWindowsGames: true,
  },
  {
    route: 'pcListings.get',
    create: createPc,
    ids: async (gameId: string, viewer: User | null, showNsfw?: boolean) =>
      idsOf((await pc(viewer, showNsfw).get({ gameId })).listings),
    showsOwnPending: false,
    showsWindowsGames: false,
  },
  {
    route: 'pcListings.byGamePaged',
    create: createPc,
    ids: async (gameId: string, viewer: User | null, showNsfw?: boolean) =>
      idsOf((await pc(viewer, showNsfw).byGamePaged({ gameId })).items),
    showsOwnPending: true,
    showsWindowsGames: false,
  },
]

function createHandheld(gameId: string, options: ReportOptions) {
  return fixtures.createListing(catalog, { gameId, deviceId }, options)
}

function createPc(gameId: string, options: ReportOptions) {
  return fixtures.createPcListing(catalog, { gameId, cpuId }, options)
}

describe.each(lists)('$route', ({ create, ids, showsOwnPending, showsWindowsGames }) => {
  it('shows each viewer the reports they may see, newest first', async () => {
    const [author, other, banned, blocked, moderator] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser({ role: Role.MODERATOR }),
    ])
    const game = await fixtures.createGame()
    await db.userBan.create({ data: { userId: banned.id, reason: 'Spam' } })
    await db.userBlock.create({ data: { blockerId: author.id, blockedId: blocked.id } })
    const add = async (day: number, user: User, status: ApprovalStatus) =>
      (
        await create(game.id, {
          authorId: user.id,
          status,
          createdAt: new Date(Date.UTC(2026, 5, day)),
        })
      ).id
    const approved = await add(1, author, ApprovalStatus.APPROVED)
    const newer = await add(9, other, ApprovalStatus.APPROVED)
    const ownPending = await add(3, author, ApprovalStatus.PENDING)
    await add(4, other, ApprovalStatus.PENDING)
    await add(5, author, ApprovalStatus.REJECTED)
    const byBanned = await add(6, banned, ApprovalStatus.APPROVED)
    const byBlocked = await add(7, blocked, ApprovalStatus.APPROVED)

    await expect(ids(game.id, null)).resolves.toEqual([newer, byBlocked, approved])
    await expect(ids(game.id, author)).resolves.toEqual(
      showsOwnPending ? [newer, ownPending, approved] : [newer, approved],
    )
    await expect(ids(game.id, moderator)).resolves.toEqual([newer, byBlocked, byBanned, approved])
  })

  it('shows adult games only to viewers who turned them on, and no unapproved games', async () => {
    const author = await fixtures.createUser()
    const adult = await fixtures.createGame({ isErotic: true })
    const pending = await fixtures.createGame({ status: ApprovalStatus.PENDING })
    const report = await create(adult.id, { authorId: author.id })
    await create(pending.id, { authorId: author.id })

    await expect(ids(adult.id, null)).resolves.toEqual([])
    await expect(ids(adult.id, author)).resolves.toEqual([])
    await expect(ids(adult.id, author, true)).resolves.toEqual([report.id])
    await expect(ids(pending.id, author)).resolves.toEqual([])
  })

  it(`${showsWindowsGames ? 'shows' : 'leaves out'} reports for Windows games`, async () => {
    const author = await fixtures.createUser()
    const windows = await db.system.upsert({
      where: { key: 'microsoft_windows' },
      create: { name: fixtures.nextName('system'), key: 'microsoft_windows' },
      update: {},
    })
    const game = await fixtures.createGame({ systemId: windows.id })
    onTestFinished(async () => {
      await db.listing.deleteMany({ where: { gameId: game.id } })
      await db.pcListing.deleteMany({ where: { gameId: game.id } })
      await db.game.delete({ where: { id: game.id } })
    })
    const report = await create(game.id, { authorId: author.id })

    await expect(ids(game.id, null)).resolves.toEqual(showsWindowsGames ? [report.id] : [])
  })
})

describe.each(['get', 'getListings'] as const)('listings.%s by games', (route) => {
  it('lists the reports of every given game and of no other', async () => {
    const author = await fixtures.createUser()
    const games = await Promise.all([0, 1, 2].map(() => fixtures.createGame()))
    const reports = await Promise.all(
      games.map((game) => createHandheld(game.id, { authorId: author.id })),
    )
    const [first, second] = games

    const result = await handheld()[route]({ gameIds: [first.id, second.id] })

    expect(idsOf(result.listings).sort()).toEqual([reports[0].id, reports[1].id].sort())
    expect(result.pagination.total).toBe(2)
  })
})

describe('page sizes', () => {
  async function gameWithReports(create: typeof createHandheld | typeof createPc, count: number) {
    const author = await fixtures.createUser()
    const game = await fixtures.createGame()
    const ids: string[] = []
    for (let day = 1; day <= count; day += 1) {
      const createdAt = new Date(Date.UTC(2026, 0, day))
      ids.unshift((await create(game.id, { authorId: author.id, createdAt })).id)
    }
    return { gameId: game.id, author, ids }
  }

  it('pages Handheld Reports by 20, and gives byGame up to 100', async () => {
    const { gameId, author, ids } = await gameWithReports(createHandheld, 23)
    const caller = handheld(author)

    const first = await caller.get({ gameIds: [gameId] })
    const second = await caller.get({ gameIds: [gameId], page: 2 })
    expect([...idsOf(first.listings), ...idsOf(second.listings)]).toEqual(ids)
    expect(first.pagination).toEqual({
      total: 23,
      pages: 2,
      page: 1,
      offset: 0,
      limit: 20,
      hasNextPage: true,
      hasPreviousPage: false,
    })
    expect(second.pagination).toMatchObject({ page: 2, offset: 20, hasNextPage: false })

    const byUser = await caller.byUser({ userId: author.id })
    expect(idsOf(byUser.listings)).toEqual(ids.slice(0, 20))
    expect(byUser.pagination).toMatchObject({ total: 23, page: 1, limit: 20 })

    const byGame = await caller.byGame({ gameId })
    expect(idsOf(byGame.listings)).toEqual(ids)
    expect(byGame.pagination).toMatchObject({ total: 23, pages: 1, limit: 100 })

    const cursorFirst = await caller.byGamePaged({ gameId })
    expect(idsOf(cursorFirst.items)).toEqual(ids.slice(0, 20))
    expect(cursorFirst.nextCursor).toBe(`2026-01-04T00:00:00.000Z_${ids[19]}`)
    const cursorSecond = await caller.byGamePaged({
      gameId,
      cursor: cursorFirst.nextCursor ?? undefined,
    })
    expect(idsOf(cursorSecond.items)).toEqual(ids.slice(20))
    expect(cursorSecond.nextCursor).toBeNull()
  })

  it('pages PC Reports by 20', async () => {
    const { gameId, author, ids } = await gameWithReports(createPc, 23)
    const caller = pc(author)

    const first = await caller.get({ gameId })
    const second = await caller.get({ gameId, page: 2 })
    expect([...idsOf(first.listings), ...idsOf(second.listings)]).toEqual(ids)
    expect(first.pagination).toEqual({
      total: 23,
      pages: 2,
      page: 1,
      offset: 0,
      limit: 20,
      hasNextPage: true,
      hasPreviousPage: false,
    })

    const cursorFirst = await caller.byGamePaged({ gameId })
    expect(idsOf(cursorFirst.items)).toEqual(ids.slice(0, 20))
    expect(cursorFirst.nextCursor).toBe(`2026-01-04T00:00:00.000Z_${ids[19]}`)
    const cursorSecond = await caller.byGamePaged({
      gameId,
      cursor: cursorFirst.nextCursor ?? undefined,
    })
    expect(idsOf(cursorSecond.items)).toEqual(ids.slice(20))
    expect(cursorSecond.nextCursor).toBeNull()
  })

  it('refuses more than 50 reports a page', async () => {
    const gameId = crypto.randomUUID()
    const refused = { code: 'BAD_REQUEST' }

    await expect(handheld().get({ limit: 51 })).rejects.toMatchObject(refused)
    await expect(handheld().byGamePaged({ gameId, limit: 51 })).rejects.toMatchObject(refused)
    await expect(pc().get({ limit: 51 })).rejects.toMatchObject(refused)
    await expect(pc().byGamePaged({ gameId, limit: 51 })).rejects.toMatchObject(refused)
  })
})

describe('response fields', () => {
  const createdAt = new Date('2099-06-01T12:00:00Z')
  const votes = { upvoteCount: 9, downvoteCount: 1, voteCount: 10, successRate: 1 }
  const voteStats = { upVotes: 9, downVotes: 1 }
  const successRate = calculateWilsonScore(9, 1)

  async function context() {
    const author = await fixtures.createUser()
    const viewer = await fixtures.createUser()
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    await db.userBan.create({ data: { userId: author.id, reason: 'Spam' } })
    await db.verifiedDeveloper.create({
      data: { userId: author.id, emulatorId: catalog.emulator.id },
    })
    const game = await fixtures.createGame({ imageUrl: 'image', boxartUrl: 'box' })
    const system = await db.system.findUniqueOrThrow({ where: { id: game.systemId } })
    const definition = await db.customFieldDefinition.create({
      data: {
        emulatorId: catalog.emulator.id,
        name: fixtures.nextName('field'),
        label: 'Driver',
        type: CustomFieldType.TEXT,
      },
    })
    return { author, viewer, moderator, game, system, definition }
  }

  const authorView = (author: User) => ({
    id: author.id,
    name: author.name,
    profileImage: null,
    isBanned: true,
  })
  const emulatorView = () => ({
    id: catalog.emulator.id,
    name: catalog.emulator.name,
    logo: null,
  })
  const performanceView = () => ({
    id: catalog.performance.id,
    label: catalog.performance.label,
    rank: 1,
  })

  it('returns the same Handheld Report fields as before', async () => {
    const { author, viewer, moderator, game, system, definition } = await context()
    const soc = await fixtures.createSoc()
    const device = await fixtures.createDevice({ socId: soc.id })
    const brand = await db.deviceBrand.findUniqueOrThrow({ where: { id: device.brandId } })
    const report = await fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: device.id },
      { authorId: author.id, notes: 'Runs well', createdAt, ...votes },
    )
    const value = await db.listingCustomFieldValue.create({
      data: { listingId: report.id, customFieldDefinitionId: definition.id, value: 'Turnip' },
    })
    const verification = await db.listingDeveloperVerification.create({
      data: { listingId: report.id, verifiedBy: viewer.id },
    })
    await db.vote.create({ data: { userId: moderator.id, listingId: report.id, value: true } })
    await fixtures.createComment(report.id, viewer.id)
    const deleted = await fixtures.createComment(report.id, viewer.id)
    await db.comment.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } })

    const summary = {
      id: report.id,
      gameId: game.id,
      deviceId: device.id,
      emulatorId: catalog.emulator.id,
      performanceId: catalog.performance.id,
      authorId: author.id,
      status: ApprovalStatus.APPROVED,
      createdAt,
      ...voteStats,
      totalVotes: 10,
      successRate,
      userVote: true,
      isVerifiedDeveloper: true,
      game: {
        id: game.id,
        title: game.title,
        imageUrl: 'image',
        boxartUrl: 'box',
        bannerUrl: null,
        system: { id: system.id, name: system.name, key: null },
      },
      device: {
        id: device.id,
        modelName: device.modelName,
        brand: { id: brand.id, name: brand.name },
        soc: { id: soc.id, name: soc.name },
      },
      emulator: emulatorView(),
      performance: { ...performanceView(), description: null },
      author: authorView(author),
      developerVerifications: [
        {
          id: verification.id,
          verifiedAt: verification.verifiedAt,
          developer: { id: viewer.id, name: viewer.name },
        },
      ],
      _count: { comments: 1 },
    }
    const detail = {
      ...summary,
      notes: 'Runs well',
      customFieldValues: [
        {
          id: value.id,
          value: 'Turnip',
          customFieldDefinition: {
            id: definition.id,
            name: definition.name,
            label: 'Driver',
            type: CustomFieldType.TEXT,
            options: null,
            defaultValue: null,
            rangeUnit: null,
            rangeDecimals: null,
            categoryId: null,
            categoryOrder: 0,
            displayOrder: 0,
            category: null,
          },
        },
      ],
    }

    const caller = handheld(moderator)
    expect((await caller.get({ gameIds: [game.id] })).listings).toEqual([detail])
    expect((await caller.getListings({ gameIds: [game.id] })).listings).toEqual([detail])
    const { customFieldValues, ...withoutSettings } = detail
    const small = { gameIds: [game.id], includeCustomFieldValues: false }
    const smallPage = await caller.get(small)
    expect(smallPage.listings).toStrictEqual([withoutSettings])
    expect(smallPage.pagination).toEqual((await caller.get({ gameIds: [game.id] })).pagination)
    expect((await caller.getListings(small)).listings).toStrictEqual([withoutSettings])
    expect((await caller.byId({ id: report.id })).customFieldValues).toEqual(customFieldValues)
    expect((await caller.byGame({ gameId: game.id })).listings).toEqual([detail])
    expect((await caller.byUser({ userId: author.id })).listings).toEqual([detail])
    expect(await caller.byGamePaged({ gameId: game.id })).toEqual({
      items: [
        {
          id: report.id,
          deviceId: device.id,
          emulatorId: catalog.emulator.id,
          notes: 'Runs well',
          createdAt,
          ...voteStats,
          successRate,
          device: { modelName: device.modelName, brand: { name: brand.name } },
          emulator: { name: catalog.emulator.name },
          performance: { label: catalog.performance.label, rank: 1 },
        },
      ],
      nextCursor: null,
    })

    const ours = async () =>
      (await caller.featured()).filter((featured) => featured.id === report.id)
    expect(await ours()).toEqual([])
    await db.userBan.deleteMany({ where: { userId: author.id } })
    expect(await ours()).toEqual([{ ...summary, author: { ...summary.author, isBanned: false } }])
  })

  it('returns the same PC Report fields as before', async () => {
    const { author, viewer, moderator, game, system, definition } = await context()
    const cpu = await fixtures.createCpu()
    const cpuBrand = await db.deviceBrand.findUniqueOrThrow({ where: { id: cpu.brandId } })
    const gpu = await db.gpu.create({
      data: { brandId: cpu.brandId, modelName: fixtures.nextName('gpu') },
    })
    const report = await fixtures.createPcListing(
      catalog,
      { gameId: game.id, cpuId: cpu.id },
      { authorId: author.id, gpuId: gpu.id, notes: 'Runs well', createdAt, ...votes },
    )
    await db.pcListingCustomFieldValue.create({
      data: { pcListingId: report.id, customFieldDefinitionId: definition.id, value: 'Turnip' },
    })
    await db.pcListingVote.create({
      data: { userId: moderator.id, pcListingId: report.id, value: false },
    })
    await fixtures.createPcComment(report.id, viewer.id)
    const deleted = await fixtures.createPcComment(report.id, viewer.id)
    await db.pcListingComment.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } })

    const caller = pc(moderator)
    const hardware = (part: { id: string; modelName: string }) => ({
      id: part.id,
      modelName: part.modelName,
      brand: { name: cpuBrand.name },
    })
    expect((await caller.get({ gameId: game.id })).listings).toEqual([
      {
        id: report.id,
        gameId: game.id,
        cpuId: cpu.id,
        gpuId: gpu.id,
        emulatorId: catalog.emulator.id,
        os: PcOs.LINUX,
        osVersion: 'test',
        memorySize: 16,
        notes: 'Runs well',
        createdAt,
        ...voteStats,
        totalVotes: 10,
        commentCount: 1,
        game: {
          id: game.id,
          title: game.title,
          imageUrl: 'image',
          system: { id: system.id, name: system.name },
        },
        cpu: hardware(cpu),
        gpu: hardware(gpu),
        emulator: emulatorView(),
        performance: performanceView(),
        author: authorView(author),
        userVote: false,
        isVerifiedDeveloper: true,
      },
    ])
    expect((await caller.byId({ id: report.id })).customFieldValues).toMatchObject([
      { value: 'Turnip', customFieldDefinition: { id: definition.id } },
    ])
    expect(await caller.byGamePaged({ gameId: game.id })).toEqual({
      items: [
        {
          id: report.id,
          cpuId: cpu.id,
          gpuId: gpu.id,
          emulatorId: catalog.emulator.id,
          os: PcOs.LINUX,
          notes: 'Runs well',
          createdAt,
          ...voteStats,
          successRate,
          cpu: { modelName: cpu.modelName, brand: { name: cpuBrand.name } },
          gpu: { modelName: gpu.modelName, brand: { name: cpuBrand.name } },
          emulator: { name: catalog.emulator.name },
          performance: { label: catalog.performance.label, rank: 1 },
        },
      ],
      nextCursor: null,
    })
  })
})

describe('lists without settings', () => {
  it('does not read the settings from the database for either report kind', async () => {
    const author = await fixtures.createUser()
    const game = await fixtures.createGame()
    await createHandheld(game.id, { authorId: author.id })
    await createPc(game.id, { authorId: author.id })
    const query = { gameId: game.id, page: 1, limit: 20 }
    const viewer = reportViewer(null)

    const handheldPage = await reportLists(db).handheldPageWithNotes(query, viewer)
    const pcPage = await reportLists(db).pcPageWithNotes(query, viewer)

    for (const reports of [handheldPage.listings, pcPage.pcListings]) {
      expect(reports).toHaveLength(1)
      expect(reports[0]).toHaveProperty('notes')
      expect(reports[0]).not.toHaveProperty('customFieldValues')
    }
  })
})

describe('listings.featured', () => {
  it('returns up to 10 well-rated approved reports, best first and then newest', async () => {
    const author = await fixtures.createUser()
    const game = await fixtures.createGame()
    const add = async (
      successRate: number,
      day: number,
      status: ApprovalStatus = ApprovalStatus.APPROVED,
    ) =>
      (
        await fixtures.createListing(
          catalog,
          { gameId: game.id, deviceId },
          {
            authorId: author.id,
            status,
            successRate,
            voteCount: 1,
            createdAt: new Date(Date.UTC(2199, 0, day)),
          },
        )
      ).id
    const perfect: string[] = []
    for (let day = 1; day <= 9; day += 1) perfect.unshift(await add(2, day))
    const best = await add(3, 1)
    await add(2, 0)
    await add(4, 20, ApprovalStatus.PENDING)

    await expect(handheld().featured().then(idsOf)).resolves.toEqual([best, ...perfect])
  })
})
