import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MAX_VERDICT_GAMES } from '@/features/reports/verdicts/shared/report-verdict.schemas'
import { adminRouter as handheldAdmin } from '@/server/api/routers/listings/admin'
import { mobileGamesRouter } from '@/server/api/routers/mobile/games'
import { adminRouter as pcAdmin } from '@/server/api/routers/pcListings/admin'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-verdicts')
const db = fixtures.db

type Catalog = Awaited<ReturnType<typeof fixtures.createReportCatalog>>

function sessionContext(user: User | null, permissions: string[] = []) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user?.id ?? null,
    session: user
      ? {
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            permissions,
            showNsfw: false,
          },
        }
      : null,
  }
}

const verdicts = mobileGamesRouter.createCaller(sessionContext(null))

let catalog: Catalog
let author: User
let moderator: User
let great: number
let poor: number

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  author = await fixtures.createUser()
  moderator = await fixtures.createUser({ role: Role.MODERATOR })
  const scale = (rank: number) =>
    db.performanceScale.create({ data: { label: fixtures.nextName('performance'), rank } })
  great = (await scale(2)).id
  poor = (await scale(5)).id
})

afterAll(async () => {
  await fixtures.cleanup()
})

interface Report {
  gameId: string
  emulatorId?: string
  hardwareId: string
  performanceId: number
  status?: ApprovalStatus
  authorId?: string | null
  createdAt?: Date
}

// Each kind names its exact hardware, a sibling that only matches through a fallback (none for
// PC), and how a moderator approves.
const handheld = {
  kind: 'handheld' as const,
  async hardware() {
    const soc = await fixtures.createSoc()
    const own = await fixtures.createDevice({ socId: soc.id })
    const sibling = await fixtures.createDevice({ socId: soc.id })
    return { exact: own.id, sibling: sibling.id, exactScope: 'device' as const }
  },
  scopeInput: (hardwareId: string) => ({ kind: 'handheld' as const, deviceId: hardwareId }),
  async report(report: Report) {
    const created = await fixtures.createListing(
      catalog,
      { gameId: report.gameId, deviceId: report.hardwareId },
      {
        performanceId: report.performanceId,
        emulatorId: report.emulatorId ?? catalog.emulator.id,
        status: report.status ?? ApprovalStatus.APPROVED,
        authorId: report.authorId === undefined ? author.id : report.authorId,
        ...(report.createdAt ? { createdAt: report.createdAt } : {}),
      },
    )
    return created.id
  },
  approve: (id: string) =>
    handheldAdmin
      .createCaller(sessionContext(moderator, [PERMISSIONS.APPROVE_LISTINGS]))
      .approve({ reportId: id }),
}

const pc = {
  kind: 'pc' as const,
  async hardware() {
    const own = await fixtures.createCpu()
    return { exact: own.id, sibling: null, exactScope: 'cpu' as const }
  },
  scopeInput: (hardwareId: string) => ({ kind: 'pc' as const, cpuId: hardwareId }),
  async report(report: Report) {
    const created = await fixtures.createPcListing(
      catalog,
      { gameId: report.gameId, cpuId: report.hardwareId },
      {
        performanceId: report.performanceId,
        emulatorId: report.emulatorId ?? catalog.emulator.id,
        status: report.status ?? ApprovalStatus.APPROVED,
        authorId: report.authorId === undefined ? author.id : report.authorId,
        ...(report.createdAt ? { createdAt: report.createdAt } : {}),
      },
    )
    return created.id
  },
  approve: (id: string) =>
    pcAdmin
      .createCaller(sessionContext(moderator, [PERMISSIONS.APPROVE_LISTINGS]))
      .approve({ reportId: id }),
}

const kinds = [handheld, pc]

describe.each(kinds)('$kind report verdicts', (kind) => {
  it('counts approved reports only, without banned authors', async () => {
    const { exact } = await kind.hardware()
    const game = await fixtures.createGame()
    const bannedAuthor = await fixtures.createUser()
    await db.userBan.create({ data: { userId: bannedAuthor.id, reason: 'Spam' } })
    const report = (performanceId: number, extra: Partial<Report> = {}) =>
      kind.report({ gameId: game.id, hardwareId: exact, performanceId, ...extra })

    await report(great, { createdAt: new Date('2026-11-01T00:00:00.000Z') })
    await report(great, { authorId: null, createdAt: new Date('2026-11-02T00:00:00.000Z') })
    await report(poor, { status: ApprovalStatus.PENDING })
    await report(poor, { status: ApprovalStatus.REJECTED })
    await report(poor, { authorId: bannedAuthor.id })
    await report(poor, { authorId: bannedAuthor.id })
    await report(poor, { authorId: bannedAuthor.id })

    const result = await verdicts.verdicts({ gameIds: [game.id], ...kind.scopeInput(exact) })

    expect(result.verdicts).toEqual([
      {
        gameId: game.id,
        scope: kind.kind === 'handheld' ? 'device' : 'cpu',
        rank: 2,
        reportCount: 2,
        latestReportAt: new Date('2026-11-02T00:00:00.000Z'),
        bestEmulator: {
          id: catalog.emulator.id,
          name: catalog.emulator.name,
          rank: 2,
          reportCount: 2,
        },
      },
    ])
  })

  it('leaves out games that are not public', async () => {
    const { exact } = await kind.hardware()
    const pending = await fixtures.createGame({ status: ApprovalStatus.PENDING })
    const adult = await fixtures.createGame({ isErotic: true })
    await kind.report({ gameId: pending.id, hardwareId: exact, performanceId: great })
    await kind.report({ gameId: adult.id, hardwareId: exact, performanceId: great })

    const result = await verdicts.verdicts({
      gameIds: [pending.id, adult.id],
      ...kind.scopeInput(exact),
    })

    expect(result.verdicts.map((verdict) => verdict.reportCount)).toEqual([0, 0])
  })

  it('gives a tie to the worse rank and falls back to the wider scope per game', async () => {
    const { exact, sibling, exactScope } = await kind.hardware()
    const [onHardware, elsewhere, untested] = await Promise.all([
      fixtures.createGame(),
      fixtures.createGame(),
      fixtures.createGame(),
    ])
    const otherHardware = sibling ?? (await kind.hardware()).exact
    await kind.report({ gameId: onHardware.id, hardwareId: exact, performanceId: great })
    await kind.report({ gameId: onHardware.id, hardwareId: exact, performanceId: poor })
    await kind.report({ gameId: onHardware.id, hardwareId: otherHardware, performanceId: great })
    await kind.report({ gameId: elsewhere.id, hardwareId: otherHardware, performanceId: poor })

    const gameIds = [onHardware.id, elsewhere.id, untested.id]
    const scoped = await verdicts.verdicts({ gameIds, ...kind.scopeInput(exact) })

    expect(
      scoped.verdicts.map(({ scope, rank, reportCount }) => ({ scope, rank, reportCount })),
    ).toEqual([
      { scope: exactScope, rank: 5, reportCount: 2 },
      sibling
        ? { scope: 'soc', rank: 5, reportCount: 1 }
        : { scope: null, rank: null, reportCount: 0 },
      { scope: null, rank: null, reportCount: 0 },
    ])

    const everywhere = await verdicts.verdicts({ gameIds, kind: kind.kind })
    expect(
      everywhere.verdicts.map(({ scope, rank, reportCount }) => ({ scope, rank, reportCount })),
    ).toEqual([
      { scope: 'all', rank: 2, reportCount: 3 },
      { scope: 'all', rank: 5, reportCount: 1 },
      { scope: null, rank: null, reportCount: 0 },
    ])
  })

  it('names the best emulator of each game', async () => {
    const { exact } = await kind.hardware()
    const { emulator: other } = await fixtures.createReportCatalog()
    const [mixed, single] = await Promise.all([fixtures.createGame(), fixtures.createGame()])
    const report = (gameId: string, emulatorId: string, performanceId: number) =>
      kind.report({ gameId, hardwareId: exact, performanceId, emulatorId })
    await report(mixed.id, catalog.emulator.id, poor)
    await report(mixed.id, catalog.emulator.id, poor)
    await report(mixed.id, other.id, great)
    await report(single.id, catalog.emulator.id, poor)

    const result = await verdicts.verdicts({
      gameIds: [mixed.id, single.id],
      ...kind.scopeInput(exact),
    })

    expect(result.verdicts).toMatchObject([
      {
        rank: 5,
        reportCount: 3,
        bestEmulator: { id: other.id, name: other.name, rank: 2, reportCount: 1 },
      },
      { rank: 5, reportCount: 1, bestEmulator: { id: catalog.emulator.id, rank: 5 } },
    ])
  })

  it('shows an approved report at once, although the verdict was cached', async () => {
    const { exact } = await kind.hardware()
    const game = await fixtures.createGame()
    await kind.report({ gameId: game.id, hardwareId: exact, performanceId: great })
    const pending = await kind.report({
      gameId: game.id,
      hardwareId: exact,
      performanceId: poor,
      status: ApprovalStatus.PENDING,
    })
    const input = { gameIds: [game.id], ...kind.scopeInput(exact) }

    expect((await verdicts.verdicts(input)).verdicts[0]).toMatchObject({ rank: 2, reportCount: 1 })

    await kind.approve(pending)

    expect((await verdicts.verdicts(input)).verdicts[0]).toMatchObject({ rank: 5, reportCount: 2 })
  })

  it(`answers up to ${MAX_VERDICT_GAMES} games, each once`, async () => {
    const game = await fixtures.createGame()
    const ids = (count: number) => Array.from({ length: count }, () => game.id)

    const result = await verdicts.verdicts({ gameIds: ids(MAX_VERDICT_GAMES), kind: kind.kind })
    expect(result.verdicts).toHaveLength(1)

    await expect(
      verdicts.verdicts({ gameIds: ids(MAX_VERDICT_GAMES + 1), kind: kind.kind }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })
})

describe('handheld report verdicts by SoC', () => {
  it('reads the SoC alone when no device is given', async () => {
    const soc = await fixtures.createSoc()
    const device = await fixtures.createDevice({ socId: soc.id })
    const game = await fixtures.createGame()
    await handheld.report({ gameId: game.id, hardwareId: device.id, performanceId: great })

    const result = await verdicts.verdicts({ gameIds: [game.id], socId: soc.id })

    expect(result.verdicts[0]).toMatchObject({ scope: 'soc', rank: 2, reportCount: 1 })
  })

  it('stays on the device when it has no SoC', async () => {
    const device = await fixtures.createDevice()
    const game = await fixtures.createGame()

    const result = await verdicts.verdicts({ gameIds: [game.id], deviceId: device.id })

    expect(result.verdicts[0]).toMatchObject({ scope: null, reportCount: 0 })
  })

  it('rejects a device that does not exist', async () => {
    const game = await fixtures.createGame()
    await expect(
      verdicts.verdicts({
        gameIds: [game.id],
        deviceId: '00000000-0000-4000-a000-000000000000',
      }),
    ).rejects.toThrow('Device not found')
  })
})
