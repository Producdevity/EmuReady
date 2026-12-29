import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { followedGamesRouter } from '@/features/reports/followed-games/server/followed-games.router'
import { reportRatingsRouter } from '@/features/reports/ratings/server/report-ratings.router'
import { clearRatingCaches } from '@/server/utils/cache/instances'
import { ApprovalStatus, CustomFieldType, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('rated-answers')
const db = fixtures.db

type Catalog = Awaited<ReturnType<typeof fixtures.createReportCatalog>>

let good: Catalog
let bad: Catalog
let author: User
let deviceId: string
let sisterId: string
let otherId: string

const ratings = reportRatingsRouter.createCaller({
  prisma: db,
  headers: new Headers(),
  session: null,
})

async function report(
  catalog: Catalog,
  target: { gameId: string; deviceId: string },
  times: number,
  options: Parameters<typeof fixtures.createListing>[2] = {},
) {
  const reports = []
  for (let index = 0; index < times; index += 1) {
    reports.push(await fixtures.createListing(catalog, target, { authorId: author.id, ...options }))
  }
  return reports
}

beforeAll(async () => {
  author = await fixtures.createUser()
  good = await fixtures.createReportCatalog()
  const worst = await fixtures.createReportCatalog()
  await db.performanceScale.update({ where: { id: worst.performance.id }, data: { rank: 8 } })
  bad = { emulator: good.emulator, performance: worst.performance }
  const soc = await fixtures.createSoc()
  deviceId = (await fixtures.createDevice({ socId: soc.id })).id
  sisterId = (await fixtures.createDevice({ socId: soc.id })).id
  otherId = (await fixtures.createDevice()).id
})

beforeEach(clearRatingCaches)
afterAll(fixtures.cleanup)

describe('games that run well', () => {
  it('have five reports of which 70% say Great or better, the most reported first', async () => {
    const { id: systemId } = await fixtures.createSystem()
    const [few, mixed, solid, popular] = await Promise.all(
      Array.from({ length: 4 }, () => fixtures.createGame({ systemId })),
    )
    await report(good, { gameId: few.id, deviceId }, 4)
    await report(good, { gameId: mixed.id, deviceId }, 5)
    await report(bad, { gameId: mixed.id, deviceId }, 4)
    await report(good, { gameId: solid.id, deviceId }, 5)
    await report(good, { gameId: popular.id, deviceId }, 7)
    await report(bad, { gameId: popular.id, deviceId }, 3)

    const answer = await ratings.wellRatedGames({ deviceId, systemId })

    expect(answer.scope).toBe('device')
    expect(answer.games).toMatchObject([
      { game: { id: popular.id }, rating: { rank: 1 }, reportCount: 10 },
      { game: { id: solid.id }, rating: { rank: 1 }, reportCount: 5 },
    ])
  })

  it('come from the chip, then from all devices, and the answer says which', async () => {
    const onChip = await fixtures.createGame()
    await report(good, { gameId: onChip.id, deviceId: sisterId }, 5)
    await report(good, { gameId: onChip.id, deviceId: otherId }, 5)
    const elsewhere = await fixtures.createGame()
    await report(good, { gameId: elsewhere.id, deviceId: otherId }, 5)

    const chip = await ratings.wellRatedGames({ deviceId, systemId: onChip.systemId })
    const all = await ratings.wellRatedGames({ deviceId, systemId: elsewhere.systemId })

    expect(chip).toMatchObject({ scope: 'chip', games: [{ reportCount: 5 }] })
    expect(chip.hardwareName).toContain('soc')
    expect(all).toMatchObject({ scope: 'all', hardwareName: null, games: [{ reportCount: 5 }] })
  })
})

describe('games with problems', () => {
  it('have five reports of which fewer than 40% say Great or better', async () => {
    const { id: systemId } = await fixtures.createSystem()
    const [broken, mixed, solid] = await Promise.all(
      Array.from({ length: 3 }, () => fixtures.createGame({ systemId })),
    )
    await report(bad, { gameId: broken.id, deviceId }, 5)
    await report(bad, { gameId: mixed.id, deviceId }, 3)
    await report(good, { gameId: mixed.id, deviceId }, 2)
    await report(good, { gameId: solid.id, deviceId }, 5)

    const answer = await ratings.wellRatedGames({ outcome: 'problems', deviceId, systemId })

    expect(answer).toMatchObject({
      scope: 'device',
      games: [{ game: { id: broken.id }, rating: { rank: 8 }, reportCount: 5 }],
    })
  })

  it('come from the given hardware only', async () => {
    const elsewhere = await fixtures.createGame()
    await report(bad, { gameId: elsewhere.id, deviceId: otherId }, 5)
    const { systemId } = elsewhere

    expect(
      (await ratings.wellRatedGames({ outcome: 'problems', deviceId, systemId })).games,
    ).toEqual([])
    expect((await ratings.wellRatedGames({ outcome: 'problems', systemId })).games).toHaveLength(1)
  })
})

it('finds the games that run well on a chip', async () => {
  const onChip = await fixtures.createGame()
  await report(good, { gameId: onChip.id, deviceId: sisterId }, 3)
  await report(good, { gameId: onChip.id, deviceId }, 2)
  const { socId } = await db.device.findUniqueOrThrow({ where: { id: deviceId } })

  expect(
    await ratings.wellRatedGames({ socId: socId ?? undefined, systemId: onChip.systemId }),
  ).toMatchObject({ scope: 'chip', games: [{ reportCount: 5 }] })
})

it.each(['handheld', 'pc'] as const)('says when the newest %s report was added', async (type) => {
  const { id: gameId } = await fixtures.createGame()
  const cpuId = (await fixtures.createCpu()).id
  const device = (await fixtures.createDevice()).id
  for (const day of ['2026-03-01', '2026-05-04', '2026-04-02']) {
    const options = { authorId: author.id, createdAt: new Date(day) }
    await (type === 'handheld'
      ? fixtures.createListing(good, { gameId, deviceId: device }, options)
      : fixtures.createPcListing(good, { gameId, cpuId }, options))
  }

  const answer =
    type === 'handheld' ? ratings.counts({ deviceId: device }) : ratings.pcCounts({ cpuId })

  expect((await answer).filter((rating) => rating.count > 0)).toEqual([
    { rank: 1, label: good.performance.label, count: 3, newestAt: new Date('2026-05-04') },
  ])
})

it('counts the reports of a device by system and names the best emulator', async () => {
  const device = (await fixtures.createDevice()).id
  const rival = await fixtures.createReportCatalog()
  const [strong, weak, rare] = await Promise.all(
    Array.from({ length: 3 }, () => fixtures.createGame()),
  )
  await report(good, { gameId: strong.id, deviceId: device }, 5)
  await report(bad, { gameId: strong.id, deviceId: device }, 1)
  await report(rival, { gameId: strong.id, deviceId: device }, 4)
  await report(bad, { gameId: weak.id, deviceId: device }, 5)
  await report(good, { gameId: rare.id, deviceId: device }, 4)

  expect(await ratings.deviceSystems({ deviceId: device })).toMatchObject([
    {
      id: strong.systemId,
      good: 9,
      total: 10,
      bestEmulator: { id: good.emulator.id, good: 5, total: 6 },
    },
    { id: weak.systemId, good: 0, total: 5, bestEmulator: null },
  ])
})

it('finds the settings that good reports change most', async () => {
  const catalog = await fixtures.createReportCatalog()
  const worse: Catalog = { emulator: catalog.emulator, performance: bad.performance }
  const game = await fixtures.createGame()
  const target = { gameId: game.id, deviceId }
  const [goodReports, badReports] = [
    await report(catalog, target, 6),
    await report(worse, target, 6),
  ]

  const emulatorId = catalog.emulator.id
  const [accuracy, vsync, notes] = await Promise.all([
    db.customFieldDefinition.create({
      data: {
        emulatorId,
        name: 'accuracy',
        label: 'Accuracy',
        type: CustomFieldType.SELECT,
        options: [
          { value: 'normal', label: 'Normal' },
          { value: 'extreme', label: 'Extreme (Slow)' },
        ],
        defaultValue: 'normal',
      },
    }),
    db.customFieldDefinition.create({
      data: {
        emulatorId,
        name: 'vsync',
        label: 'VSync',
        type: CustomFieldType.BOOLEAN,
        defaultValue: true,
      },
    }),
    db.customFieldDefinition.create({
      data: { emulatorId, name: 'notes', label: 'Notes', type: CustomFieldType.TEXTAREA },
    }),
  ])
  await db.listingCustomFieldValue.createMany({
    data: [
      ...goodReports.flatMap(({ id: listingId }, index) => [
        {
          listingId,
          customFieldDefinitionId: accuracy.id,
          value: index < 5 ? 'extreme' : 'normal',
        },
        { listingId, customFieldDefinitionId: vsync.id, value: true },
        { listingId, customFieldDefinitionId: notes.id, value: 'Same text' },
      ]),
      ...badReports.map(({ id: listingId }) => ({
        listingId,
        customFieldDefinitionId: accuracy.id,
        value: 'normal',
      })),
    ],
  })

  expect(await ratings.emulatorSettings({ emulatorId })).toEqual({
    reportCount: 6,
    settings: [{ id: accuracy.id, label: 'Accuracy', value: 'Extreme (Slow)', count: 5, total: 6 }],
  })
})

it('combines both kinds when judging an emulator and counting settings', async () => {
  const catalog = await fixtures.createReportCatalog()
  const emulatorId = catalog.emulator.id
  const game = await fixtures.createGame()
  const cpu = await fixtures.createCpu()
  const field = await db.customFieldDefinition.create({
    data: {
      emulatorId,
      name: 'sync',
      label: 'Sync',
      type: CustomFieldType.BOOLEAN,
      defaultValue: false,
    },
  })
  const handheld = await report(catalog, { gameId: game.id, deviceId }, 3)
  const target = { gameId: game.id, cpuId: cpu.id }
  const pc = await Promise.all([
    fixtures.createPcListing(catalog, target),
    fixtures.createPcListing(catalog, target),
    fixtures.createPcListing(catalog, target, { status: ApprovalStatus.PENDING }),
  ])
  const answer = { customFieldDefinitionId: field.id, value: true }
  await db.listingCustomFieldValue.createMany({
    data: handheld.map((row) => ({ ...answer, listingId: row.id })),
  })
  await db.pcListingCustomFieldValue.createMany({
    data: pc.map((row) => ({ ...answer, pcListingId: row.id })),
  })
  expect((await ratings.wellRatedGames({ emulatorId })).games).toMatchObject([
    { game: { id: game.id }, reportCount: 5 },
  ])
  expect(await ratings.emulatorSettings({ emulatorId })).toMatchObject({
    reportCount: 5,
    settings: [{ id: field.id, count: 5, total: 5 }],
  })
})

it('counts the new reports of followed games, both kinds, most first', async () => {
  const viewer = await fixtures.createUser()
  const cpuId = (await fixtures.createCpu()).id
  const [busy, calm, quiet, unfollowed] = await Promise.all(
    Array.from({ length: 4 }, () => fixtures.createGame()),
  )
  await db.gameFollow.createMany({
    data: [busy, calm, quiet].map((game) => ({ userId: viewer.id, gameId: game.id })),
  })
  await report(good, { gameId: busy.id, deviceId }, 1)
  await fixtures.createPcListing(good, { gameId: busy.id, cpuId }, { authorId: author.id })
  await report(bad, { gameId: calm.id, deviceId }, 1)
  await report(good, { gameId: calm.id, deviceId }, 1, { status: ApprovalStatus.PENDING })
  await report(good, { gameId: quiet.id, deviceId }, 1, { createdAt: new Date('2026-01-01') })
  await report(good, { gameId: unfollowed.id, deviceId }, 3)

  const caller = followedGamesRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    session: { user: { ...viewer, permissions: [], showNsfw: false } },
  })

  expect(await caller.news()).toMatchObject({
    followedCount: 3,
    games: [
      { game: { id: busy.id }, newReportCount: 2, rating: { rank: 1 } },
      { game: { id: calm.id }, newReportCount: 1, rating: { rank: 8 } },
    ],
  })
})
