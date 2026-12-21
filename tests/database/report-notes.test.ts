import { afterAll, describe, expect, it } from 'vitest'
import { ReportCreateRepository } from '@/features/reports/create/server/report-create.repository'
import { PcOs } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('report-notes')
const { db } = fixtures
const repository = new ReportCreateRepository(db)

afterAll(fixtures.cleanup)

async function reportFields(notes: string) {
  const [catalog, game] = await Promise.all([fixtures.createReportCatalog(), fixtures.createGame()])
  await db.emulator.update({
    where: { id: catalog.emulator.id },
    data: { systems: { connect: { id: game.systemId } } },
  })
  return {
    gameId: game.id,
    emulatorId: catalog.emulator.id,
    performanceId: catalog.performance.id,
    notes,
  }
}

const kinds = [
  {
    kind: 'handheld',
    async create(notes: string) {
      const [author, device, fields] = await Promise.all([
        fixtures.createUser(),
        fixtures.createDevice(),
        reportFields(notes),
      ])
      const { id } = await repository.create({
        reportType: 'handheld',
        author,
        report: { ...fields, deviceId: device.id },
      })
      return db.listing.findUniqueOrThrow({ where: { id }, select: { notes: true } })
    },
  },
  {
    kind: 'pc',
    async create(notes: string) {
      const [author, cpu, fields] = await Promise.all([
        fixtures.createUser(),
        fixtures.createCpu(),
        reportFields(notes),
      ])
      const { id } = await repository.create({
        reportType: 'pc',
        author,
        report: { ...fields, cpuId: cpu.id, memorySize: 16, os: PcOs.LINUX, osVersion: '6.12' },
      })
      return db.pcListing.findUniqueOrThrow({ where: { id }, select: { notes: true } })
    },
  },
]

describe.each(kinds)('$kind report notes', (kind) => {
  it('are stored as typed, apart from surrounding whitespace', async () => {
    const text = '<script>alert("1 < 2")</script> `javascript:` 日本語 <3'

    await expect(kind.create(`  ${text}\n`)).resolves.toEqual({ notes: text })
  })
})
