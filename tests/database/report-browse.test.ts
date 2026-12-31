import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createReportBrowseRouter } from '@/features/reports/browse/server/report-browse.router'
import {
  type HandheldFilters,
  type PcFilters,
  type ReportFilters,
  ReportFiltersSchema,
} from '@/features/reports/browse/shared/report-filters.schemas'
import { INTEGRATED_GRAPHICS_ID } from '@/features/reports/shared/pc-graphics'
import { reportBrowsing } from '@/server/api/reports-composition'
import { ApprovalStatus, CustomFieldType, PcOs, type Prisma, type Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('report-browse')
const db = fixtures.db
const router = createReportBrowseRouter(reportBrowsing)

type Viewer = { id: string; name: string | null; email: string | null; role: Role } | null

function caller(viewer: Viewer = null) {
  return router.createCaller({
    prisma: db,
    headers: new Headers(),
    session: viewer && {
      user: {
        id: viewer.id,
        name: viewer.name,
        email: viewer.email,
        role: viewer.role,
        permissions: [],
        showNsfw: false,
      },
    },
  })
}

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let poor: { id: number }
let processor: { id: string }

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  poor = await db.performanceScale.create({ data: { label: fixtures.nextName('poor'), rank: 4 } })
  processor = await fixtures.createCpu()
})

afterAll(async () => {
  await fixtures.cleanup()
})

function handheld(filters: Partial<HandheldFilters> = {}): ReportFilters {
  return ReportFiltersSchema.parse({ type: 'handheld', ...filters })
}

function pc(filters: Partial<PcFilters> = {}): ReportFilters {
  return ReportFiltersSchema.parse({ type: 'pc', ...filters })
}

function counts(perfect: number, poorCount = 0) {
  return [perfect, 0, 0, poorCount, 0, 0, 0, 0]
}

const kinds = [
  {
    kind: 'handheld' as const,
    hardware: 'deviceIds' as const,
    filters: (systemIds: string[], more: Partial<ReportFilters> = {}) =>
      ReportFiltersSchema.parse({ type: 'handheld', systemIds, ...more }),
    createHardware: async () => (await fixtures.createDevice()).id,
    createReport: (
      gameId: string,
      hardwareId: string,
      options: Partial<Prisma.ListingUncheckedCreateInput & Prisma.PcListingUncheckedCreateInput>,
    ) => fixtures.createListing(catalog, { gameId, deviceId: hardwareId }, options),
    answer: (reportId: string, customFieldDefinitionId: string, value: string | boolean) =>
      db.listingCustomFieldValue.create({
        data: { listingId: reportId, customFieldDefinitionId, value },
      }),
  },
  {
    kind: 'pc' as const,
    hardware: 'gpuIds' as const,
    filters: (systemIds: string[], more: Partial<ReportFilters> = {}) =>
      ReportFiltersSchema.parse({ type: 'pc', systemIds, ...more }),
    createHardware: async () => (await fixtures.createGpu()).id,
    createReport: (
      gameId: string,
      hardwareId: string,
      options: Partial<Prisma.ListingUncheckedCreateInput & Prisma.PcListingUncheckedCreateInput>,
    ) =>
      fixtures.createPcListing(
        catalog,
        { gameId, cpuId: processor.id },
        { gpuId: hardwareId, ...options },
      ),
    answer: (reportId: string, customFieldDefinitionId: string, value: string | boolean) =>
      db.pcListingCustomFieldValue.create({
        data: { pcListingId: reportId, customFieldDefinitionId, value },
      }),
  },
]

describe.each(kinds)('browsing $kind reports', (kind) => {
  async function twoGames() {
    const system = await fixtures.createSystem()
    const [author, member, first, second, used, other] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createGame({ systemId: system.id, title: 'zelda dragon' }),
      fixtures.createGame({ systemId: system.id, title: 'metal quest' }),
      kind.createHardware(),
      kind.createHardware(),
    ])
    await Promise.all([
      kind.createReport(first.id, used, { authorId: author.id }),
      kind.createReport(first.id, used, { authorId: member.id }),
      kind.createReport(first.id, other, { authorId: author.id, performanceId: poor.id }),
      kind.createReport(second.id, other, { authorId: author.id, performanceId: poor.id }),
      kind.createReport(second.id, used, {
        authorId: member.id,
        status: ApprovalStatus.PENDING,
      }),
    ])
    return { system, author, member, first, second, used, other }
  }

  it('counts approved reports per rating, whatever the minimum rating is', async () => {
    const { system, member } = await twoGames()

    const all = await caller(member).summary({ filters: kind.filters([system.id]) })
    const best = await caller(member).summary({
      filters: kind.filters([system.id], { ratings: [1] }),
    })

    expect(all.ratings).toEqual(counts(2, 2))
    expect(best).toEqual(all)
  })

  it('lists the reports the numbers count', async () => {
    const { system, member } = await twoGames()

    const all = await caller(member).reports({ filters: kind.filters([system.id]) })
    const best = await caller(member).reports({
      filters: kind.filters([system.id], { ratings: [1, 2, 3] }),
    })
    const mine = await caller(member).reports({
      filters: kind.filters([system.id], { onlyMine: true }),
    })

    expect(all.type).toBe(kind.kind)
    expect(all.pagination.total).toBe(4)
    expect(best.reports.map((report) => report.performance.rank)).toEqual([1, 1])
    expect(mine.reports.map((report) => report.author?.id)).toEqual([member.id])
  })

  it('counts the other kind with the filters both kinds have', async () => {
    const { system, first } = await twoGames()
    const [device, cpu] = await Promise.all([fixtures.createDevice(), fixtures.createCpu()])
    await fixtures.createListing(catalog, { gameId: first.id, deviceId: device.id })
    await fixtures.createPcListing(catalog, { gameId: first.id, cpuId: cpu.id })

    const summary = await caller().summary({ filters: kind.filters([system.id]) })

    expect(summary.ratings).toEqual(counts(3, 2))
    expect(summary.otherType).toEqual(counts(1))
  })

  it('counts reports per option and leaves out the choices of that filter only', async () => {
    const { system, used, other } = await twoGames()
    const filters = kind.filters([system.id], { [kind.hardware]: [used] })

    const hardware = await caller().options({ filters, filter: kind.hardware })
    const emulators = await caller().options({ filters, filter: 'emulatorIds' })

    expect(hardware.slice(0, 2).map((option) => [option.id, option.ratings])).toEqual(
      expect.arrayContaining([
        [used, counts(2)],
        [other, counts(0, 2)],
      ]),
    )
    expect(hardware.at(-1)?.ratings).toEqual(counts(0))
    expect(emulators[0]).toMatchObject({ id: catalog.emulator.id, ratings: counts(2) })
  })

  it('shows games with the rating most matching reports give', async () => {
    const { system, first, second } = await twoGames()
    const unused = await fixtures.createGame({ systemId: system.id })
    const filters = kind.filters([system.id])

    const games = await caller().games({ filters })
    const best = await caller().games({ filters: { ...filters, ratings: [1] } })
    const without = await caller().games({ filters, scope: 'withoutReports' })
    const all = await caller().games({ filters, scope: 'all', limit: 2, page: 2 })

    expect(games.games.map(({ id, rank, reportCount }) => [id, rank, reportCount])).toEqual([
      [first.id, 1, 3],
      [second.id, 4, 1],
    ])
    expect(best.games.map((game) => game.id)).toEqual([first.id])
    expect(without.games.map(({ id, rank }) => [id, rank])).toEqual([[unused.id, null]])
    expect(all).toMatchObject({
      games: [{ id: unused.id, reportCount: 0 }],
      pagination: { total: 3, pages: 2 },
    })
  })

  it('says when a game has another rating on all hardware or on the own one', async () => {
    const { system, first, second, other } = await twoGames()
    const verdicts = (answer: Awaited<ReturnType<ReturnType<typeof caller>['games']>>) =>
      new Map(answer.games.map((game) => [game.id, game.otherVerdict]))

    const onOther = await caller().games({
      filters: kind.filters([system.id], { [kind.hardware]: [other] }),
      ownHardwareIds: [other],
    })
    const onAll = await caller().games({
      filters: kind.filters([system.id]),
      ownHardwareIds: [other],
    })

    expect(verdicts(onOther)).toEqual(
      new Map([
        [first.id, { hardware: 'all', rank: 1 }],
        [second.id, null],
      ]),
    )
    expect(verdicts(onAll)).toEqual(
      new Map([
        [first.id, { hardware: 'own', rank: 4 }],
        [second.id, null],
      ]),
    )
  })

  it('searches titles on the games page and also the notes among reports', async () => {
    const { system, first, used } = await twoGames()
    await kind.createReport(first.id, used, { notes: 'Stutters in the quarry' })
    const search = (words: string) => kind.filters([system.id], { search: words })

    const byTitle = await caller().games({ filters: search('Drágon zel') })
    const noteInTitles = await caller().games({ filters: search('quarry') })
    const byNote = await caller().reports({ filters: search('quarry') })
    const signs = await caller().games({ filters: search('!!!') })
    const titlesOnly = await caller().summary({
      filters: { ...search('zelda'), searchTitles: true },
    })

    expect(byTitle.games.map((game) => game.id)).toEqual([first.id])
    expect(noteInTitles.games).toEqual([])
    expect(signs.games).toEqual([])
    expect(byNote.pagination.total).toBe(1)
    expect(titlesOnly.ratings).toEqual(counts(3, 1))
  })

  it('offers the changes that find reports, most reports first', async () => {
    const { system, first, used, other } = await twoGames()
    await kind.createReport(first.id, used, {})
    const typo = kind.filters([system.id], { [kind.hardware]: [used], search: 'nowhere' })
    const tooStrict = kind.filters([system.id], { [kind.hardware]: [other], ratings: [1] })

    expect(await caller().filterChanges({ filters: typo })).toEqual([
      { change: 'search', reportCount: 3 },
    ])
    expect(await caller().filterChanges({ filters: tooStrict })).toEqual([
      { change: kind.hardware, reportCount: 3 },
      { change: 'ratings', reportCount: 2 },
    ])
  })

  it('names the chosen options and leaves out IDs that name nothing', async () => {
    const { system, used } = await twoGames()
    const unknown = '00000000-0000-4000-a000-000000000001'

    const selected = await caller().selected({
      filters: kind.filters([system.id, unknown], { [kind.hardware]: [used] }),
    })

    expect(selected.options.systemIds).toEqual([{ id: system.id, name: system.name, detail: null }])
    expect(selected.options[kind.hardware]?.map((option) => option.id)).toEqual([used])
  })

  it('hides reports of banned authors from every number', async () => {
    const { system, author } = await twoGames()
    await db.userBan.create({ data: { userId: author.id, reason: 'Spam' } })

    const summary = await caller().summary({ filters: kind.filters([system.id]) })
    const games = await caller().games({ filters: kind.filters([system.id]) })

    expect(summary.ratings).toEqual(counts(1))
    expect(games.games.map((game) => game.reportCount)).toEqual([1])
  })

  describe('emulator settings', () => {
    async function driverReports() {
      const { system, first, used } = await twoGames()
      const field = await db.customFieldDefinition.create({
        data: {
          emulatorId: catalog.emulator.id,
          name: fixtures.nextName('driver'),
          label: 'Driver',
          type: CustomFieldType.TEXT,
          defaultValue: 'System driver',
        },
      })
      const answers = ['Turnip v25.3', 'turnip 25.3', 'Turnip v25.3', 'System driver', ' ']
      for (const [index, answer] of answers.entries()) {
        const report = await kind.createReport(first.id, used, {
          performanceId: index === 1 ? poor.id : catalog.performance.id,
        })
        await kind.answer(report.id, field.id, answer)
      }
      return { system, field }
    }

    it('counts different spellings of one answer together', async () => {
      const { system, field } = await driverReports()
      const filters = kind.filters([system.id], { emulatorIds: [catalog.emulator.id] })

      const values = await caller().settingValues({ filters, fieldId: field.id })
      const fields = await caller().settingFields({
        type: kind.kind,
        emulatorId: catalog.emulator.id,
      })

      expect(values).toEqual([
        { key: 'turnip 25.3', label: 'Turnip v25.3', isDefault: false, ratings: counts(2, 1) },
        { key: 'system driver', label: 'System driver', isDefault: true, ratings: counts(1) },
      ])
      expect(fields.find((candidate) => candidate.id === field.id)).toMatchObject({
        label: 'Driver',
        isToggle: false,
        valueCount: 2,
      })
    })

    it('finds every spelling and nothing for an unused answer', async () => {
      const { system, field } = await driverReports()
      const withDriver = (values: string[]) =>
        kind.filters([system.id], {
          emulatorIds: [catalog.emulator.id],
          settings: [{ fieldId: field.id, values }],
        })

      const turnip = await caller().summary({ filters: withDriver(['turnip 25.3']) })
      const either = await caller().summary({
        filters: withDriver(['turnip 25.3', 'system driver']),
      })
      const unused = await caller().summary({ filters: withDriver(['turnip 1.0']) })
      const selected = await caller().selected({
        filters: withDriver(['turnip 25.3', 'turnip 1.0']),
      })

      expect(turnip.ratings).toEqual(counts(2, 1))
      expect(either.ratings).toEqual(counts(3, 1))
      expect(unused.ratings).toEqual(counts(0))
      expect(selected.settings).toEqual([
        {
          fieldId: field.id,
          label: 'Driver',
          values: [{ key: 'turnip 25.3', label: 'Turnip v25.3' }],
        },
      ])
    })
  })
})

describe('devices and chips', () => {
  it('adds the devices with the same chip and counts them beforehand', async () => {
    const soc = await fixtures.createSoc()
    const system = await fixtures.createSystem()
    const [game, mine, twin, other] = await Promise.all([
      fixtures.createGame({ systemId: system.id }),
      fixtures.createDevice({ socId: soc.id }),
      fixtures.createDevice({ socId: soc.id }),
      fixtures.createDevice(),
    ])
    for (const device of [mine, twin, twin, other]) {
      await fixtures.createListing(catalog, { gameId: game.id, deviceId: device.id })
    }
    const filters = { systemIds: [system.id], deviceIds: [mine.id] }

    const own = await caller().summary({ filters: handheld(filters) })
    const same = await caller().summary({ filters: handheld({ ...filters, sameChip: true }) })
    const either = await caller().summary({
      filters: handheld({ systemIds: [system.id], deviceIds: [other.id], socIds: [soc.id] }),
    })
    const chips = await caller().options({ filters: handheld(filters), filter: 'socIds' })

    expect(own).toMatchObject({
      ratings: counts(1),
      sameChip: { chips: [soc.name], more: counts(2) },
    })
    expect(same.ratings).toEqual(counts(3))
    expect(either.ratings).toEqual(counts(4))
    expect(chips[0]).toMatchObject({ id: soc.id, ratings: counts(3) })
  })
})

describe('PC hardware', () => {
  it('filters by memory, operating system and integrated graphics', async () => {
    const system = await fixtures.createSystem()
    const [game, cpu, gpu] = await Promise.all([
      fixtures.createGame({ systemId: system.id }),
      fixtures.createCpu(),
      fixtures.createGpu(),
    ])
    const target = { gameId: game.id, cpuId: cpu.id }
    await fixtures.createPcListing(catalog, target, { memorySize: 8 })
    await fixtures.createPcListing(catalog, target, { memorySize: 16, gpuId: gpu.id })
    await fixtures.createPcListing(catalog, target, {
      memorySize: 32,
      gpuId: gpu.id,
      os: PcOs.WINDOWS,
    })
    const total = async (filters: Partial<PcFilters>) =>
      (await caller().reports({ filters: pc({ systemIds: [system.id], ...filters }) })).pagination
        .total

    expect(await total({ minMemory: 16 })).toBe(2)
    expect(await total({ minMemory: 16, maxMemory: 16 })).toBe(1)
    expect(await total({ os: [PcOs.WINDOWS] })).toBe(1)
    expect(await total({ gpuIds: [INTEGRATED_GRAPHICS_ID] })).toBe(1)
    expect(await total({ gpuIds: [INTEGRATED_GRAPHICS_ID, gpu.id] })).toBe(3)

    const cards = await caller().options({
      filters: pc({ systemIds: [system.id] }),
      filter: 'gpuIds',
    })
    expect(cards.slice(0, 2).map((card) => [card.id, card.ratings])).toEqual([
      [gpu.id, counts(2)],
      [INTEGRATED_GRAPHICS_ID, counts(1)],
    ])
    const totals = await caller().optionTotals({ type: 'pc', gameId: game.id })
    expect(totals).toEqual({
      options: { gpuIds: 2, cpuIds: 1, os: 2, systemIds: 1, emulatorIds: 1 },
      memorySizes: [8, 16, 32],
    })
  })
})
