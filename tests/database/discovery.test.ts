import { afterAll, describe, expect, it } from 'vitest'
import { discovery } from '@/server/api/reports-composition'
import { ApprovalStatus } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('discovery')
const { db, prefix } = fixtures
const service = discovery(db)

afterAll(fixtures.cleanup)

describe('stats', () => {
  it('counts public reports and games, every device, emulator and user', async () => {
    const before = await service.stats()
    const author = await fixtures.createUser()
    const system = await fixtures.createSystem()
    const approvedGame = await fixtures.createGame({ systemId: system.id })
    const pendingGame = await fixtures.createGame({
      systemId: system.id,
      status: ApprovalStatus.PENDING,
    })
    const adultGame = await fixtures.createGame({ systemId: system.id, isErotic: true })
    const device = await fixtures.createDevice()
    const cpu = await fixtures.createCpu()
    const catalog = await fixtures.createReportCatalog()
    const target = { gameId: approvedGame.id, deviceId: device.id }
    await fixtures.createListing(catalog, target, { authorId: author.id })
    await fixtures.createListing(catalog, target, {
      authorId: author.id,
      status: ApprovalStatus.PENDING,
    })
    for (const gameId of [pendingGame.id, adultGame.id]) {
      await fixtures.createListing(catalog, { gameId, deviceId: device.id })
      await fixtures.createPcListing(catalog, { gameId, cpuId: cpu.id })
    }
    await fixtures.createPcListing(
      catalog,
      { gameId: approvedGame.id, cpuId: cpu.id },
      { authorId: author.id, status: ApprovalStatus.REJECTED },
    )
    await fixtures.createPcListing(
      catalog,
      { gameId: approvedGame.id, cpuId: cpu.id },
      { authorId: author.id },
    )

    const after = await service.stats()

    expect(after.totalListings - before.totalListings).toBe(1)
    expect(after.totalPcListings - before.totalPcListings).toBe(1)
    expect(after.totalReports - before.totalReports).toBe(2)
    expect(after.totalGames - before.totalGames).toBe(1)
    expect(after.totalDevices - before.totalDevices).toBe(1)
    expect(after.totalEmulators - before.totalEmulators).toBe(1)
    expect(after.totalUsers - before.totalUsers).toBe(1)
    expect(after.totalReports).toBe(after.totalListings + after.totalPcListings)
  })
})

describe('systems', () => {
  it('lists the mobile fields of every system ordered by name', async () => {
    const first = await db.system.create({
      data: { name: `${prefix}-a`, key: `${prefix}-key`, tgdbPlatformId: 4321 },
    })
    const second = await db.system.create({ data: { name: `${prefix}-b` } })

    const systems = await service.systems()

    expect(systems.filter((system) => [first.name, second.name].includes(system.name))).toEqual([
      { id: first.id, name: first.name, key: `${prefix}-key`, tgdbPlatformId: 4321 },
      { id: second.id, name: second.name, key: null, tgdbPlatformId: null },
    ])
  })
})

describe('performance scales', () => {
  it('lists id, label and rank ordered by rank', async () => {
    const high = await db.performanceScale.create({
      data: { label: `${prefix}-high`, rank: 9_001, description: 'hidden' },
    })
    const low = await db.performanceScale.create({
      data: { label: `${prefix}-low`, rank: 9_000 },
    })

    const scales = await service.performanceScales()

    const ranks = scales.map((scale) => scale.rank)
    expect(ranks).toEqual([...ranks].sort((left, right) => left - right))
    expect(scales.filter((scale) => [low.label, high.label].includes(scale.label))).toEqual([
      { id: low.id, label: low.label, rank: 9_000 },
      { id: high.id, label: high.label, rank: 9_001 },
    ])
  })
})

describe('search suggestions', () => {
  it('matches approved games, devices by model or brand, and emulators, ignoring case', async () => {
    const term = `${prefix}-find`
    const system = await fixtures.createSystem()
    const game = await db.game.create({
      data: {
        title: `${term.toUpperCase()} game`,
        status: ApprovalStatus.APPROVED,
        systemId: system.id,
      },
    })
    await db.game.create({
      data: { title: `${term} pending`, status: ApprovalStatus.PENDING, systemId: system.id },
    })
    const brand = await db.deviceBrand.create({ data: { name: `${term}-brand` } })
    const byBrand = await db.device.create({ data: { brandId: brand.id, modelName: 'plain' } })
    const otherBrand = await fixtures.createBrand()
    const byModel = await db.device.create({
      data: { brandId: otherBrand.id, modelName: `${term}-model` },
    })
    const emulator = await db.emulator.create({ data: { name: `${term}-emulator` } })

    const suggestions = await service.searchSuggestions(term, 30, false)

    expect(suggestions).toHaveLength(4)
    expect(suggestions).toEqual(
      expect.arrayContaining([
        { id: game.id, title: game.title, type: 'game', subtitle: system.name },
        { id: byBrand.id, title: 'plain', type: 'device', subtitle: brand.name },
        { id: byModel.id, title: byModel.modelName, type: 'device', subtitle: otherBrand.name },
        { id: emulator.id, title: emulator.name, type: 'emulator' },
      ]),
    )
    expect(suggestions.map((suggestion) => suggestion.type)).toEqual([
      'game',
      'device',
      'device',
      'emulator',
    ])
  })

  it('takes a third of the limit, rounded up, from each kind and cuts the total to the limit', async () => {
    const term = `${prefix}-cap`
    const system = await fixtures.createSystem()
    const brand = await fixtures.createBrand()
    for (const index of [1, 2, 3]) {
      await db.game.create({
        data: {
          title: `${term}-game-${index}`,
          status: ApprovalStatus.APPROVED,
          systemId: system.id,
        },
      })
      await db.device.create({ data: { brandId: brand.id, modelName: `${term}-device-${index}` } })
      await db.emulator.create({ data: { name: `${term}-emulator-${index}` } })
    }

    const four = await service.searchSuggestions(term, 4, false)
    const three = await service.searchSuggestions(term, 3, false)

    expect(four.map((suggestion) => suggestion.type)).toEqual(['game', 'game', 'device', 'device'])
    expect(three.map((suggestion) => suggestion.type)).toEqual(['game', 'device', 'emulator'])
  })

  it('shows adult games only to viewers who opted in', async () => {
    const term = `${prefix}-adult`
    const system = await fixtures.createSystem()
    const adult = await fixtures.createGame({
      title: `${term} game`,
      isErotic: true,
      systemId: system.id,
    })

    const hidden = await service.searchSuggestions(term, 30, false)
    const shown = await service.searchSuggestions(term, 30, true)

    expect(hidden).toEqual([])
    expect(shown.map((suggestion) => suggestion.id)).toEqual([adult.id])
  })

  it('suggests no games for signs alone', async () => {
    const system = await fixtures.createSystem()
    await fixtures.createGame({ systemId: system.id })

    const suggestions = await service.searchSuggestions('!!!', 9, false)

    expect(suggestions.filter(({ type }) => type === 'game')).toEqual([])
  })

  it('lists each kind alphabetically', async () => {
    const term = `${prefix}-order`
    const system = await fixtures.createSystem()
    const brand = await fixtures.createBrand()
    for (const letter of ['c', 'a', 'b']) {
      await fixtures.createGame({ title: `${term}-${letter}`, systemId: system.id })
      await db.device.create({ data: { brandId: brand.id, modelName: `${term}-${letter}` } })
      await db.emulator.create({ data: { name: `${term}-${letter}` } })
    }

    const suggestions = await service.searchSuggestions(term, 9, false)

    const titles = (type: string) =>
      suggestions.filter((suggestion) => suggestion.type === type).map(({ title }) => title)
    const alphabetical = ['a', 'b', 'c'].map((letter) => `${term}-${letter}`)
    expect(titles('game')).toEqual(alphabetical)
    expect(titles('device')).toEqual(alphabetical)
    expect(titles('emulator')).toEqual(alphabetical)
  })
})
