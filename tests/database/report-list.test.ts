import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { listingsRouter } from '@/server/api/routers/listings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Prisma, Role, type User } from '@orm/client'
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
    createHardware: async () => {
      const device = await fixtures.createDevice()
      const brand = await db.deviceBrand.findUniqueOrThrow({ where: { id: device.brandId } })
      return { id: device.id, names: [device.modelName, brand.name] }
    },
    createReport: async (
      hardwareId: string,
      authorId: string,
      status: ApprovalStatus,
      words: { title?: string; notes?: string } = {},
    ) => {
      const game = await fixtures.createGame(words.title ? { title: words.title } : {})
      const report = await fixtures.createListing(
        catalog,
        { gameId: game.id, deviceId: hardwareId },
        { authorId, status, notes: words.notes },
      )
      return report.id
    },
    setSuccessRate: (id: string, successRate: number) =>
      db.listing.update({ where: { id }, data: { successRate } }),
    sortByVerified: async (user: User, hardwareId: string, sortDirection: 'asc' | 'desc') => {
      const page = await listingsRouter
        .createCaller(context(user))
        .get({ deviceIds: [hardwareId], sortField: 'successRate', sortDirection })
      return page.listings.map((report) => report.id)
    },
    listIds: async (user: User, permissions: string[], hardwareId: string, search?: string) => {
      const page = await listingsRouter
        .createCaller(context(user, permissions))
        .get({ deviceIds: [hardwareId], limit: 50, searchTerm: search })
      return page.listings.map((report) => report.id)
    },
  },
  {
    kind: 'pc',
    createHardware: async () => {
      const cpu = await fixtures.createCpu()
      const brand = await db.deviceBrand.findUniqueOrThrow({ where: { id: cpu.brandId } })
      return { id: cpu.id, names: [cpu.modelName, brand.name] }
    },
    createReport: async (
      hardwareId: string,
      authorId: string,
      status: ApprovalStatus,
      words: { title?: string; notes?: string } = {},
    ) => {
      const game = await fixtures.createGame(words.title ? { title: words.title } : {})
      const report = await fixtures.createPcListing(
        catalog,
        { gameId: game.id, cpuId: hardwareId },
        { authorId, status, notes: words.notes },
      )
      return report.id
    },
    setSuccessRate: (id: string, successRate: number) =>
      db.pcListing.update({ where: { id }, data: { successRate } }),
    sortByVerified: async (user: User, hardwareId: string, sortDirection: 'asc' | 'desc') => {
      const page = await pcListingsRouter
        .createCaller(context(user))
        .get({ cpuIds: [hardwareId], sortField: 'successRate', sortDirection })
      return page.pcListings.map((report) => report.id)
    },
    listIds: async (user: User, permissions: string[], hardwareId: string, search?: string) => {
      const page = await pcListingsRouter
        .createCaller(context(user, permissions))
        .get({ cpuIds: [hardwareId], limit: 50, searchTerm: search })
      return page.pcListings.map((report) => report.id)
    },
  },
]

describe.each(kinds)('$kind report list', (kind) => {
  async function catalogOfReports() {
    const [author, bannedAuthor] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const { id: hardwareId } = await kind.createHardware()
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

  it('sorts by success rate in both directions', async () => {
    const member = await fixtures.createUser()
    const { id: hardwareId } = await kind.createHardware()
    const ids: string[] = []
    for (const successRate of [0.5, 0.9, 0.1]) {
      const id = await kind.createReport(hardwareId, member.id, ApprovalStatus.APPROVED)
      await kind.setSuccessRate(id, successRate)
      ids.push(id)
    }
    const [middle, best, worst] = ids

    expect(await kind.sortByVerified(member, hardwareId, 'asc')).toEqual([worst, middle, best])
    expect(await kind.sortByVerified(member, hardwareId, 'desc')).toEqual([best, middle, worst])
  })

  it('finds a report only when every word matches its game, emulator, notes or hardware', async () => {
    const member = await fixtures.createUser()
    const hardware = await kind.createHardware()
    const report = await kind.createReport(hardware.id, member.id, ApprovalStatus.APPROVED, {
      title: 'Metroid Prime',
      notes: 'Stable frames',
    })
    const search = (words: string) => kind.listIds(member, [], hardware.id, words)

    for (const name of [catalog.emulator.name, 'STABLE', ...hardware.names]) {
      expect(await search(`  metroid   ${name} `)).toEqual([report])
    }
    expect(await search('metroid halo')).toEqual([])
    expect(await search('   ')).toEqual([report])
    expect(await search('metroid x%x')).toEqual([])
    expect(await search('Metroid - Prime')).toEqual([report])
    expect(await search('!!!')).toEqual([])
  })

  it.each([
    ['Pokémon Ruby', 'pokemon'],
    ["Assassin's Creed", 'assassins creed'],
    ['Spider-Man 2', 'spiderman ii'],
  ])('finds a report about %s by "%s"', async (title, search) => {
    const [member, hardware] = [await fixtures.createUser(), await kind.createHardware()]
    const report = await kind.createReport(hardware.id, member.id, ApprovalStatus.APPROVED, {
      title,
    })

    expect(await kind.listIds(member, [], hardware.id, search)).toEqual([report])
  })

  it('does not find a report by letters across the words of its title', async () => {
    const [member, hardware] = [await fixtures.createUser(), await kind.createHardware()]
    await kind.createReport(hardware.id, member.id, ApprovalStatus.APPROVED, {
      title: 'Dragon Ball',
    })

    expect(await kind.listIds(member, [], hardware.id, 'nba')).toEqual([])
  })
})

it('finds a PC report by its GPU model and brand', async () => {
  const member = await fixtures.createUser()
  const game = await fixtures.createGame({ title: 'Metroid Prime' })
  const cpu = await fixtures.createCpu()
  const brand = await fixtures.createBrand()
  const gpu = await db.gpu.create({
    data: { brandId: brand.id, modelName: fixtures.nextName('gpu') },
  })
  const report = await fixtures.createPcListing(
    catalog,
    { gameId: game.id, cpuId: cpu.id },
    { authorId: member.id, gpuId: gpu.id },
  )

  for (const name of [gpu.modelName, brand.name]) {
    const page = await pcListingsRouter
      .createCaller(context(member, []))
      .get({ cpuIds: [cpu.id], limit: 50, searchTerm: `metroid ${name}` })
    expect(page.pcListings.map((row) => row.id)).toEqual([report.id])
  }
})

it('orders devices, CPUs and GPUs by brand before model', async () => {
  const member = await fixtures.createUser()
  const systemId = (await fixtures.createSystem()).id
  for (const [brand, modelName] of [
    ['Alpha', 'Z'],
    ['Beta', 'A'],
    ['Alpha', 'B'],
  ]) {
    const name = `${fixtures.prefix}-${brand}`
    const { id: brandId } = await db.deviceBrand.upsert({
      where: { name },
      create: { name },
      update: {},
    })
    const data = { brandId, modelName }
    const device = await db.device.create({ data })
    const cpu = await db.cpu.create({ data })
    const gpu = await db.gpu.create({ data })
    const { id: gameId } = await fixtures.createGame({ systemId })
    await fixtures.createListing(catalog, { gameId, deviceId: device.id })
    await fixtures.createPcListing(catalog, { gameId, cpuId: cpu.id }, { gpuId: gpu.id })
  }
  const filters = { systemIds: [systemId], sortDirection: Prisma.SortOrder.asc }
  const handheld = await listingsRouter
    .createCaller(context(member))
    .get({ ...filters, sortField: 'device' })
  expect(handheld.listings.map((row) => row.device.modelName)).toEqual(['B', 'Z', 'A'])
  const pc = pcListingsRouter.createCaller(context(member))
  for (const sortField of ['cpu', 'gpu'] as const) {
    const { pcListings } = await pc.get({ ...filters, sortField })
    expect(pcListings.map((row) => row[sortField]?.modelName)).toEqual(['B', 'Z', 'A'])
  }
})
