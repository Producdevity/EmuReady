import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { emulatorsRouter } from '@/server/api/routers/emulators'
import { mobileEmulatorsRouter } from '@/server/api/routers/mobile/emulators'
import { EmulatorsRepository } from '@/server/repositories/emulators.repository'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Prisma, Role } from '@orm'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('emulator-reports')
const { db, prefix } = fixtures
const context = { prisma: db, headers: new Headers(), session: null, apiKey: null, viewerId: null }
const web = emulatorsRouter.createCaller(context)
const mobile = mobileEmulatorsRouter.createCaller(context)
const admin = emulatorsRouter.createCaller({
  ...context,
  session: {
    user: {
      id: 'admin',
      role: Role.ADMIN,
      permissions: [PERMISSIONS.ACCESS_ADMIN_PANEL, PERMISSIONS.VIEW_STATISTICS],
      name: null,
      email: null,
      showNsfw: false,
    },
  },
})

type Catalog = Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let handheld: Catalog
let pc: Catalog
let mixed: Catalog
let empty: Catalog

beforeAll(async () => {
  handheld = await fixtures.createReportCatalog()
  pc = await fixtures.createReportCatalog()
  mixed = await fixtures.createReportCatalog()
  empty = await fixtures.createReportCatalog()
  const gameId = (await fixtures.createGame()).id
  const deviceId = (await fixtures.createDevice()).id
  const cpuId = (await fixtures.createCpu()).id
  await fixtures.createListing(handheld, { gameId, deviceId })
  await fixtures.createListing(mixed, { gameId, deviceId })
  await fixtures.createPcListing(mixed, { gameId, cpuId })
  for (let i = 0; i < 3; i++) await fixtures.createPcListing(pc, { gameId, cpuId })
  for (const options of [
    { status: ApprovalStatus.PENDING },
    { status: ApprovalStatus.REJECTED },
    { deletedAt: new Date() },
  ]) {
    await fixtures.createListing(empty, { gameId, deviceId }, options)
    await fixtures.createPcListing(empty, { gameId, cpuId }, options)
  }
})
afterAll(fixtures.cleanup)

describe.each(['handheld', 'pc'] as const)('%s emulator catalog', (kind) => {
  it('offers only emulators with approved reports of this kind', async () => {
    const result = await web.get({ search: prefix, reportType: kind })
    const only = kind === 'handheld' ? handheld : pc
    expect(new Set(result.emulators.map((e) => e.id))).toEqual(
      new Set([only.emulator.id, mixed.emulator.id]),
    )
    expect(result.pagination.total).toBe(2)
  })
})
it('counts only approved reports on web and mobile, and every undeleted report for admins', async () => {
  const id = empty.emulator.id
  const zero = { listings: 0, pcListings: 0 }
  expect((await web.byId({ id }))._count).toMatchObject(zero)
  expect((await mobile.byId({ id }))?._count).toEqual(zero)
  const input = {
    search: prefix,
    sortField: 'listingCount',
    sortDirection: Prisma.SortOrder.desc,
  } as const
  const ordered = [pc, mixed, handheld, empty].map((c) => c.emulator.id)
  const { emulators } = await web.get(input)
  expect(emulators.map((e) => e.id)).toEqual(ordered)
  expect(emulators.at(-1)?._count).toMatchObject(zero)
  const cards = await mobile.get({ search: prefix })
  expect(cards.map((e) => e.id)).toEqual(ordered)
  expect(cards[0]._count).toEqual({ listings: 0, pcListings: 3 })
  const first = await admin.getForAdmin({ ...input, limit: 1 })
  expect(first.emulators).toMatchObject([{ id, _count: { listings: 2, pcListings: 2 } }])
  expect(first.pagination.total).toBe(4)
  const next = await admin.getForAdmin({ ...input, limit: 1, page: 2 })
  expect(next.emulators[0].id).toBe(pc.emulator.id)
})
it('includes PC-only emulators in popularity and statistics', async () => {
  const trending = await new EmulatorsRepository(db).getTrending(10000)
  expect(
    trending.filter((row) => row.name.startsWith(prefix)).map((row) => [row.id, row.listingCount]),
  ).toEqual([
    [pc.emulator.id, 3],
    [mixed.emulator.id, 2],
    [handheld.emulator.id, 1],
  ])
  const before = await admin.stats()
  const catalog = await fixtures.createReportCatalog()
  await fixtures.createPcListing(catalog, {
    gameId: (await fixtures.createGame()).id,
    cpuId: (await fixtures.createCpu()).id,
  })
  expect((await admin.stats()).withListings).toBe(before.withListings + 1)
})
