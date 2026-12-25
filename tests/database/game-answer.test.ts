import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DRIVER_VERSION_FIELD_NAME, EMULATOR_VERSION_FIELD_NAME } from '@/constants/customFields'
import { createGameReportsRouter } from '@/features/reports/game-reports/server/game-reports.router'
import { gameAnswers, gameReportFacets } from '@/server/api/reports-composition'
import { ApprovalStatus, CustomFieldType, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('game-answer')
const db = fixtures.db
const router = createGameReportsRouter(gameReportFacets, gameAnswers)

type Catalog = Awaited<ReturnType<typeof fixtures.createReportCatalog>>

let good: Catalog
let bad: Catalog
let rival: Catalog
let author: User
let deviceId: string
let sisterId: string
let otherId: string
let cpuId: string

function callerFor(user: User | null) {
  return router.createCaller({
    prisma: db,
    headers: new Headers(),
    session: user ? { user: { ...user, permissions: [], showNsfw: false } } : null,
  })
}

async function report(
  catalog: Catalog,
  target: { gameId: string; deviceId: string },
  options: Parameters<typeof fixtures.createListing>[2] & { times?: number } = {},
) {
  const { times = 1, ...rest } = options
  const reports = []
  for (let index = 0; index < times; index += 1) {
    reports.push(await fixtures.createListing(catalog, target, { authorId: author.id, ...rest }))
  }
  return reports[0]
}

beforeAll(async () => {
  author = await fixtures.createUser()
  good = await fixtures.createReportCatalog()
  const worst = await fixtures.createReportCatalog()
  await db.performanceScale.update({ where: { id: worst.performance.id }, data: { rank: 8 } })
  bad = { emulator: good.emulator, performance: worst.performance }
  rival = { emulator: worst.emulator, performance: good.performance }
  const soc = await fixtures.createSoc()
  deviceId = (await fixtures.createDevice({ socId: soc.id })).id
  sisterId = (await fixtures.createDevice({ socId: soc.id })).id
  otherId = (await fixtures.createDevice()).id
  cpuId = (await fixtures.createCpu()).id
})

afterAll(async () => {
  await db.userBan.deleteMany({ where: { user: { clerkId: { startsWith: fixtures.prefix } } } })
  await fixtures.cleanup()
})

describe('the answer for a device', () => {
  it('comes from the device, then its chip, then all devices', async () => {
    const onDevice = (await fixtures.createGame()).id
    await report(good, { gameId: onDevice, deviceId })
    await report(bad, { gameId: onDevice, deviceId: otherId }, { times: 2 })
    const onChip = (await fixtures.createGame()).id
    await report(good, { gameId: onChip, deviceId: sisterId })
    await report(bad, { gameId: onChip, deviceId: otherId }, { times: 2 })
    const elsewhere = (await fixtures.createGame()).id
    await report(bad, { gameId: elsewhere, deviceId: otherId }, { times: 2 })

    const ask = (gameId: string) => callerFor(null).answer({ gameId, type: 'handheld', deviceId })

    expect(await ask(onDevice)).toMatchObject({
      scope: 'device',
      device: { id: deviceId },
      verdict: { rank: 1, count: 1, total: 1 },
      allDevices: { rank: 8, count: 2, total: 3 },
    })
    expect(await ask(onChip)).toMatchObject({ scope: 'chip', verdict: { rank: 1, total: 1 } })
    expect(await ask(elsewhere)).toMatchObject({ scope: 'all', verdict: { rank: 8, total: 2 } })
  })

  it('says when the newest report of the device and of all devices was added', async () => {
    const gameId = (await fixtures.createGame()).id
    const [older, newer] = [new Date('2026-03-01'), new Date('2026-05-04')]
    await report(good, { gameId, deviceId }, { createdAt: older })
    await report(bad, { gameId, deviceId: otherId }, { createdAt: newer })

    expect(await callerFor(null).answer({ gameId, type: 'handheld', deviceId })).toMatchObject({
      verdict: { newestAt: older },
      allDevices: { newestAt: newer },
    })
  })

  it('counts approved reports of authors who are not banned', async () => {
    const gameId = (await fixtures.createGame()).id
    const banned = await fixtures.createUser()
    await db.userBan.create({
      data: { userId: banned.id, bannedById: author.id, reason: 'test' },
    })
    await report(good, { gameId, deviceId }, { status: ApprovalStatus.PENDING })
    await report(good, { gameId, deviceId }, { authorId: banned.id })

    expect(await callerFor(null).answer({ gameId, type: 'handheld', deviceId })).toBeNull()
  })

  it('leaves out reports of someone the viewer blocked', async () => {
    const gameId = (await fixtures.createGame()).id
    const [viewer, blocked] = [await fixtures.createUser(), await fixtures.createUser()]
    await db.userBlock.create({ data: { blockerId: viewer.id, blockedId: blocked.id } })
    await report(good, { gameId, deviceId }, { authorId: blocked.id })
    const own = await report(bad, { gameId, deviceId })

    const ask = (user: User | null) =>
      callerFor(user).answer({ gameId, type: 'handheld', deviceId })

    expect((await ask(null))?.verdict.total).toBe(2)
    expect(await ask(viewer)).toMatchObject({ verdict: { total: 1 }, report: { id: own.id } })
  })
})

describe('the best emulator', () => {
  it('needs five reports and else comes from more devices', async () => {
    const gameId = (await fixtures.createGame()).id
    await report(rival, { gameId, deviceId }, { times: 4 })
    await report(good, { gameId, deviceId: otherId }, { times: 5 })

    const answer = await callerFor(null).answer({ gameId, type: 'handheld', deviceId })

    expect(answer).toMatchObject({
      scope: 'device',
      emulator: { id: good.emulator.id, scope: 'all', isBest: true, good: 5, total: 5 },
      report: { hardware: expect.stringContaining('device') },
    })
  })

  it('is only the most reported one when none has five reports', async () => {
    const gameId = (await fixtures.createGame()).id
    await report(rival, { gameId, deviceId })
    await report(good, { gameId, deviceId }, { times: 2 })

    expect(await callerFor(null).answer({ gameId, type: 'handheld', deviceId })).toMatchObject({
      emulator: { id: good.emulator.id, scope: 'device', isBest: false, good: 2, total: 2 },
    })
  })
})

describe('the best report', () => {
  it('has the best rating, then the most helpful votes, and names what differs from the default', async () => {
    const gameId = (await fixtures.createGame()).id
    await report(bad, { gameId, deviceId }, { upvoteCount: 50 })
    await report(good, { gameId, deviceId }, { upvoteCount: 1 })
    const best = await report(good, { gameId, deviceId }, { upvoteCount: 9 })

    const answers = [
      { name: 'renderer', label: 'Renderer', defaultValue: 'OpenGL', value: 'Vulkan' },
      { name: 'filter', label: 'Filter', defaultValue: 'Bilinear', value: 'Bilinear' },
      { name: DRIVER_VERSION_FIELD_NAME, label: 'Driver Version', value: 'Turnip 25.3' },
      { name: EMULATOR_VERSION_FIELD_NAME, label: 'Emulator Version', value: '7fd3e10' },
    ]
    for (const [displayOrder, { value, ...field }] of answers.entries()) {
      const definition = await db.customFieldDefinition.create({
        data: {
          emulatorId: good.emulator.id,
          type: CustomFieldType.TEXT,
          displayOrder,
          ...field,
        },
      })
      await db.listingCustomFieldValue.create({
        data: { listingId: best.id, customFieldDefinitionId: definition.id, value },
      })
    }

    const answer = await callerFor(null).answer({ gameId, type: 'handheld', deviceId })

    expect(answer?.report).toMatchObject({
      id: best.id,
      authorName: author.name,
      rating: { rank: 1 },
      settings: [
        { label: 'Driver Version', value: 'Turnip 25.3' },
        { label: 'Emulator Version', value: '7fd3e10' },
        { label: 'Renderer', value: 'Vulkan' },
      ],
    })
  })
})

it('answers for PC Reports over all hardware', async () => {
  const gameId = (await fixtures.createGame()).id
  const target = { gameId, cpuId }
  const best = await fixtures.createPcListing(good, target, { authorId: author.id })
  await fixtures.createPcListing(bad, target, { authorId: author.id })

  expect(await callerFor(null).answer({ gameId, type: 'handheld' })).toBeNull()
  expect(await callerFor(null).answer({ gameId, type: 'pc' })).toMatchObject({
    device: null,
    scope: 'all',
    verdict: { rank: 8, count: 1, total: 2 },
    emulator: { id: good.emulator.id, isBest: false, good: 1, total: 2 },
    report: { id: best.id, hardware: expect.stringContaining('cpu') },
  })
})
