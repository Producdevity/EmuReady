import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { ApprovalStatus, PcOs, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-filter-counts')
const { db } = fixtures
const search = fixtures.nextName('notes')

function context(user: User | null, showNsfw = false) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user?.id ?? null,
    session: user ? { user: { ...user, permissions: [], showNsfw } } : null,
  }
}

async function createReports() {
  const [member, banned, blocked, blocker, moderator] = await Promise.all([
    fixtures.createUser(),
    fixtures.createUser(),
    fixtures.createUser(),
    fixtures.createUser(),
    fixtures.createUser({ role: Role.MODERATOR }),
  ])
  await db.userBan.create({ data: { userId: banned.id, reason: 'Spam' } })
  await db.userBlock.createMany({
    data: [
      { blockerId: member.id, blockedId: blocked.id },
      { blockerId: blocker.id, blockedId: member.id },
    ],
  })
  const [first, second] = await Promise.all([
    fixtures.createReportCatalog(),
    fixtures.createReportCatalog(),
  ])
  const otherRatings = await db.performanceScale.createManyAndReturn({
    data: [8, 7, 6, 5, 4, 3, 2].map((rank) => ({ label: fixtures.nextName('rating'), rank })),
  })
  const game = await fixtures.createGame()
  const other = await fixtures.createGame()
  const adult = await fixtures.createGame({ systemId: game.systemId, isErotic: true })
  const pending = await fixtures.createGame({ status: ApprovalStatus.PENDING })
  const windows = await db.system.upsert({
    where: { key: 'microsoft_windows' },
    create: { name: fixtures.nextName('system'), key: 'microsoft_windows' },
    update: {},
  })
  const windowsGame = await fixtures.createGame({ systemId: windows.id })
  const socs = await Promise.all([0, 1, 2].map(() => fixtures.createSoc()))
  const devices = await Promise.all([
    fixtures.createDevice({ socId: socs[0].id }),
    fixtures.createDevice({ socId: socs[0].id }),
    fixtures.createDevice({ socId: socs[1].id }),
    fixtures.createDevice(),
    fixtures.createDevice(),
  ])
  const cpus = await Promise.all([fixtures.createCpu(), fixtures.createCpu()])
  const gpus = await Promise.all(
    cpus.map(({ brandId }) =>
      db.gpu.create({ data: { brandId, modelName: fixtures.nextName('gpu') } }),
    ),
  )

  async function add(
    author: User | null,
    {
      catalog = first,
      gameId = game.id,
      hardware = 0,
      status = ApprovalStatus.APPROVED,
      performanceId = catalog.performance.id,
      deletedAt = null,
      notes = search,
    }: {
      catalog?: typeof first
      gameId?: string
      hardware?: number
      status?: ApprovalStatus
      performanceId?: number
      deletedAt?: Date | null
      notes?: string
    } = {},
  ) {
    const common = { authorId: author?.id ?? null, status, performanceId, deletedAt, notes }
    await fixtures.createListing(catalog, { gameId, deviceId: devices[hardware].id }, common)
    await fixtures.createPcListing(
      catalog,
      { gameId, cpuId: cpus[hardware % 2].id },
      {
        ...common,
        gpuId: gpus[hardware % 3]?.id ?? null,
        os: hardware === 1 ? PcOs.WINDOWS : PcOs.LINUX,
      },
    )
  }
  await add(member)
  for (const rating of otherRatings) await add(member, { performanceId: rating.id })
  await add(member, { hardware: 1 })
  await add(member, { hardware: 2 })
  await add(null, { hardware: 3 })
  await add(member, { catalog: second })
  await add(member, { gameId: other.id })
  await add(member, { gameId: adult.id })
  await add(member, { gameId: pending.id })
  await add(member, { gameId: windowsGame.id })
  await add(member, { status: ApprovalStatus.PENDING })
  await add(member, { status: ApprovalStatus.REJECTED })
  await add(member, { deletedAt: new Date() })
  await add(member, { notes: 'unrelated' })
  await add(banned)
  await add(blocked)
  await add(blocker)

  const common = {
    systemIds: [game.systemId, other.systemId, pending.systemId, windows.id],
    emulatorIds: [first.emulator.id, second.emulator.id],
  }
  return {
    windowsGame,
    member,
    banned,
    moderator,
    handheld: {
      ...common,
      deviceIds: devices.map(({ id }) => id),
      socIds: socs.map(({ id }) => id),
    },
    pc: {
      ...common,
      cpuIds: cpus.map(({ id }) => id),
      gpuIds: gpus.map(({ id }) => id),
      osList: Object.values(PcOs),
    },
  }
}

let reports: Awaited<ReturnType<typeof createReports>>
beforeAll(async () => {
  reports = await createReports()
})
afterAll(async () => {
  if (reports) {
    const where = { gameId: reports.windowsGame.id }
    await db.listing.deleteMany({ where })
    await db.pcListing.deleteMany({ where })
    await db.game.delete({ where: { id: reports.windowsGame.id } })
  }
  await fixtures.cleanup()
})

const groups: Record<string, string> = {
  systemIds: 'systems',
  emulatorIds: 'emulators',
  deviceIds: 'devices',
  socIds: 'socs',
  cpuIds: 'cpus',
  gpuIds: 'gpus',
  osList: 'os',
}

describe.each([
  { kind: 'handheld', router: mobileListingsRouter },
  { kind: 'pc', router: mobilePcListingsRouter },
] as const)('$kind filter counts', ({ kind, router }) => {
  it('returns empty groups for an unmatched search', async () => {
    const caller = router.createCaller(context(null))
    const counts = await caller.filterCounts({ search: fixtures.nextName('absent') })
    expect(Object.values(counts).every((group) => Object.keys(group).length === 0)).toBe(true)
  })

  async function compare(
    user: User | null,
    showNsfw: boolean,
    selections: Partial<typeof reports.handheld & typeof reports.pc>,
  ) {
    const caller = router.createCaller(context(user, showNsfw))
    const input = { search, ...selections }
    const counts = await caller.filterCounts(input)
    const expected: Record<string, Record<string, number[]>> = {}
    for (const [field, options] of Object.entries<string[]>(reports[kind])) {
      const byId: Record<string, number[]> = {}
      for (const id of options) {
        const page = await caller.get({ ...input, [field]: [id], limit: 50 })
        expect(page.listings).toHaveLength(page.pagination.total)
        if (!page.pagination.total) continue
        byId[id] = Array.from(
          { length: 8 },
          (_, i) => page.listings.filter(({ performance }) => performance.rank === i + 1).length,
        )
      }
      expected[groups[field]] = byId
    }
    expect(Object.keys(expected.systems)).not.toHaveLength(0)
    expect(counts).toEqual(expected)
  }

  it('matches every option and rank for each viewer', async () => {
    await compare(null, false, {})
    await compare(reports.member, false, {})
    await compare(reports.member, true, {})
    await compare(reports.moderator, false, {})
    await compare(reports.banned, false, {})
  })

  it('replaces only the selected group and retains all other filters', async () => {
    const { systemIds, emulatorIds } = reports[kind]
    const common = { systemIds: [systemIds[0]], emulatorIds: [emulatorIds[0]] }
    if (kind === 'pc') {
      const { cpuIds, gpuIds } = reports.pc
      await compare(null, false, { cpuIds: [cpuIds[0]] })
      await compare(null, false, { gpuIds: [gpuIds[0]] })
      await compare(null, false, { osList: [PcOs.WINDOWS] })
      await compare(null, false, {
        ...common,
        cpuIds: [cpuIds[0]],
        gpuIds: [gpuIds[0]],
        osList: [PcOs.LINUX],
      })
    } else {
      const { deviceIds, socIds } = reports.handheld
      await compare(null, false, { deviceIds: [deviceIds[0]] })
      await compare(null, false, { socIds: [socIds[1]] })
      await compare(null, false, {
        ...common,
        deviceIds: [deviceIds[0], deviceIds[3]],
        socIds: [socIds[0]],
      })
    }
  })
})
