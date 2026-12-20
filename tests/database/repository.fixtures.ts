import { randomUUID } from 'node:crypto'
import { createPrismaClient } from '@/server/prisma-client'
import { ApprovalStatus, PcOs, type Prisma, Role } from '@orm/client'

// Every row a test file creates carries the file's prefix in a unique column, so files run in any
// order and cleanup() removes only their own rows.
export function createRepositoryFixtures(name: string) {
  const db = createPrismaClient()
  const prefix = `${name}-${randomUUID()}`
  let sequence = 0

  function nextName(label = 'row') {
    sequence += 1
    return `${prefix}-${label}-${sequence}`
  }

  async function createUser(
    options: {
      name?: string
      role?: Role
      settings?: Omit<Prisma.UserSettingsUncheckedCreateInput, 'userId'>
      createdAt?: Date
    } = {},
  ) {
    const id = nextName('user')
    return db.user.create({
      data: {
        clerkId: id,
        email: `${id}@example.invalid`,
        name: options.name ?? id,
        role: options.role ?? Role.USER,
        ...(options.createdAt ? { createdAt: options.createdAt } : {}),
        ...(options.settings ? { settings: { create: options.settings } } : {}),
      },
    })
  }

  function createSystem() {
    return db.system.create({ data: { name: nextName('system') } })
  }

  async function createGame(
    options: Partial<Omit<Prisma.GameUncheckedCreateInput, 'systemId'>> & {
      systemId?: string
    } = {},
  ) {
    const systemId = options.systemId ?? (await createSystem()).id
    return db.game.create({
      data: { title: nextName('game'), status: ApprovalStatus.APPROVED, ...options, systemId },
    })
  }

  async function createBrand() {
    return db.deviceBrand.create({ data: { name: nextName('brand') } })
  }

  async function createSoc(options: Partial<Prisma.SoCUncheckedCreateInput> = {}) {
    return db.soC.create({
      data: { name: nextName('soc'), manufacturer: 'Test', ...options },
    })
  }

  async function createDevice(options: { brandId?: string; socId?: string | null } = {}) {
    const brandId = options.brandId ?? (await createBrand()).id
    return db.device.create({
      data: { brandId, modelName: nextName('device'), socId: options.socId ?? null },
    })
  }

  async function createReportCatalog() {
    const emulator = await db.emulator.create({ data: { name: nextName('emulator') } })
    const performance = await db.performanceScale.create({
      data: { label: nextName('performance'), rank: 1 },
    })
    return { emulator, performance }
  }

  async function createListing(
    catalog: Awaited<ReturnType<typeof createReportCatalog>>,
    target: { gameId: string; deviceId: string },
    options: Partial<Prisma.ListingUncheckedCreateInput> = {},
  ) {
    return db.listing.create({
      data: {
        ...target,
        emulatorId: catalog.emulator.id,
        performanceId: catalog.performance.id,
        status: ApprovalStatus.APPROVED,
        ...options,
      },
    })
  }

  async function createPcListing(
    catalog: Awaited<ReturnType<typeof createReportCatalog>>,
    target: { gameId: string; cpuId: string },
    options: Partial<Prisma.PcListingUncheckedCreateInput> = {},
  ) {
    return db.pcListing.create({
      data: {
        ...target,
        emulatorId: catalog.emulator.id,
        performanceId: catalog.performance.id,
        status: ApprovalStatus.APPROVED,
        memorySize: 16,
        os: PcOs.LINUX,
        osVersion: 'test',
        ...options,
      },
    })
  }

  function createComment(listingId: string, userId: string) {
    return db.comment.create({ data: { listingId, userId, content: nextName('comment') } })
  }

  function createPcComment(pcListingId: string, userId: string) {
    return db.pcListingComment.create({
      data: { pcListingId, userId, content: nextName('comment') },
    })
  }

  async function createCpu() {
    const brand = await createBrand()
    return db.cpu.create({ data: { brandId: brand.id, modelName: nextName('cpu') } })
  }

  async function cleanup() {
    const users = await db.user.findMany({
      where: { clerkId: { startsWith: prefix } },
      select: { id: true },
    })
    const userIds = users.map((user) => user.id)
    const ownedByTest = {
      OR: [{ authorId: { in: userIds } }, { game: { system: { name: { startsWith: prefix } } } }],
    }
    const reports = [
      ...(await db.listing.findMany({ where: ownedByTest, select: { id: true } })),
      ...(await db.pcListing.findMany({ where: ownedByTest, select: { id: true } })),
    ]
    await db.notificationEvent.deleteMany({
      where: {
        OR: [
          { actorId: { in: userIds } },
          { subjectId: { in: reports.map((report) => report.id) } },
        ],
      },
    })
    await db.listing.deleteMany({ where: ownedByTest })
    await db.pcListing.deleteMany({ where: ownedByTest })
    await db.game.deleteMany({ where: { system: { name: { startsWith: prefix } } } })
    await db.system.deleteMany({ where: { name: { startsWith: prefix } } })
    await db.device.deleteMany({ where: { brand: { name: { startsWith: prefix } } } })
    await db.cpu.deleteMany({ where: { brand: { name: { startsWith: prefix } } } })
    await db.gpu.deleteMany({ where: { brand: { name: { startsWith: prefix } } } })
    await db.soC.deleteMany({ where: { name: { startsWith: prefix } } })
    await db.deviceBrand.deleteMany({ where: { name: { startsWith: prefix } } })
    await db.emulator.deleteMany({ where: { name: { startsWith: prefix } } })
    await db.performanceScale.deleteMany({ where: { label: { startsWith: prefix } } })
    await db.user.deleteMany({ where: { id: { in: userIds } } })
    await db.$disconnect()
  }

  return {
    db,
    prefix,
    nextName,
    createUser,
    createSystem,
    createGame,
    createBrand,
    createSoc,
    createDevice,
    createCpu,
    createReportCatalog,
    createListing,
    createPcListing,
    createComment,
    createPcComment,
    cleanup,
  }
}
