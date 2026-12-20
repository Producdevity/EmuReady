import { randomUUID } from 'node:crypto'
import { ApprovalStatus, PcOs } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

type Fixtures = ReturnType<typeof createRepositoryFixtures>

export interface VoteSpec {
  value: boolean
  createdAt?: Date
}

// Builds reports, comments and votes for the vote moderation tests. Each report receives one vote
// because a user votes once per report.
export function createVoteFixtures(name: string) {
  const fixtures: Fixtures = createRepositoryFixtures(name)
  const { db } = fixtures
  let shared: Promise<{
    catalog: Awaited<ReturnType<Fixtures['createReportCatalog']>>
    systemId: string
    deviceId: string
    cpuId: string
  }> | null = null

  function sharedCatalog() {
    shared ??= (async () => {
      const [catalog, system, device, cpu] = await Promise.all([
        fixtures.createReportCatalog(),
        fixtures.createSystem(),
        fixtures.createDevice(),
        fixtures.createCpu(),
      ])
      return { catalog, systemId: system.id, deviceId: device.id, cpuId: cpu.id }
    })()
    return shared
  }

  // A named game gets its own system, so a title can repeat across tests.
  async function createGame(title?: string) {
    if (title) return fixtures.createGame({ title: `${fixtures.prefix}-${title}` })
    const { systemId } = await sharedCatalog()
    return fixtures.createGame({ systemId })
  }

  async function createHandheldReport(authorId: string | null, title?: string) {
    const { catalog, deviceId } = await sharedCatalog()
    const game = await createGame(title)
    return fixtures.createListing(catalog, { gameId: game.id, deviceId }, { authorId })
  }

  async function createPcReport(authorId: string | null, title?: string) {
    const { catalog, cpuId } = await sharedCatalog()
    const game = await createGame(title)
    return fixtures.createPcListing(catalog, { gameId: game.id, cpuId }, { authorId })
  }

  async function castHandheldVotes(userId: string, authorId: string | null, specs: VoteSpec[]) {
    const { catalog, deviceId } = await sharedCatalog()
    const game = await createGame()
    const reportIds = specs.map(() => randomUUID())
    await db.listing.createMany({
      data: reportIds.map((id) => ({
        id,
        authorId,
        gameId: game.id,
        deviceId,
        emulatorId: catalog.emulator.id,
        performanceId: catalog.performance.id,
        status: ApprovalStatus.APPROVED,
      })),
    })
    await db.vote.createMany({
      data: specs.map((spec, index) => ({
        userId,
        listingId: reportIds[index] ?? '',
        value: spec.value,
        ...(spec.createdAt ? { createdAt: spec.createdAt } : {}),
      })),
    })
    return reportIds
  }

  async function castPcVotes(userId: string, authorId: string | null, specs: VoteSpec[]) {
    const { catalog, cpuId } = await sharedCatalog()
    const game = await createGame()
    const reportIds = specs.map(() => randomUUID())
    await db.pcListing.createMany({
      data: reportIds.map((id) => ({
        id,
        authorId,
        gameId: game.id,
        cpuId,
        emulatorId: catalog.emulator.id,
        performanceId: catalog.performance.id,
        status: ApprovalStatus.APPROVED,
        memorySize: 16,
        os: PcOs.LINUX,
        osVersion: 'test',
      })),
    })
    await db.pcListingVote.createMany({
      data: specs.map((spec, index) => ({
        userId,
        pcListingId: reportIds[index] ?? '',
        value: spec.value,
        ...(spec.createdAt ? { createdAt: spec.createdAt } : {}),
      })),
    })
    return reportIds
  }

  async function cleanup() {
    const users = await db.user.findMany({
      where: { clerkId: { startsWith: fixtures.prefix } },
      select: { id: true },
    })
    const ids = users.map((user) => user.id)
    await db.auditLog.deleteMany({
      where: { OR: [{ actorId: { in: ids } }, { targetUserId: { in: ids } }] },
    })
    await db.notificationEvent.deleteMany({ where: { actorId: { in: ids } } })
    await fixtures.cleanup()
  }

  return {
    ...fixtures,
    createGame,
    createHandheldReport,
    createPcReport,
    castHandheldVotes,
    castPcVotes,
    cleanup,
  }
}
