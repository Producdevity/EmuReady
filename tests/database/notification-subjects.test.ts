import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { NotificationSubjectRepository } from '@/features/notifications/server/recipients/notification-subject.repository'
import { NotificationSubjectType } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('notification-subjects')
const { db } = fixtures
const repository = new NotificationSubjectRepository(db)

afterAll(fixtures.cleanup)

async function createPcReport(options: { withGpu: boolean }) {
  const author = await fixtures.createUser()
  const game = await fixtures.createGame()
  const brand = await fixtures.createBrand()
  const cpu = await db.cpu.create({ data: { brandId: brand.id, modelName: 'Ryzen 7 7800X3D' } })
  const gpu = options.withGpu
    ? await db.gpu.create({ data: { brandId: brand.id, modelName: 'RTX 4070' } })
    : null
  const catalog = await fixtures.createReportCatalog()
  const report = await fixtures.createPcListing(
    catalog,
    { gameId: game.id, cpuId: cpu.id },
    { authorId: author.id, gpuId: gpu?.id ?? null },
  )
  return { author, game, brand, catalog, report }
}

describe('NotificationSubjectRepository.findReport', () => {
  it('names the CPU and GPU of a PC Report', async () => {
    const { author, game, brand, catalog, report } = await createPcReport({ withGpu: true })

    const subject = await repository.findReport(NotificationSubjectType.PC_LISTING, report.id)

    expect(subject).toMatchObject({
      subjectType: NotificationSubjectType.PC_LISTING,
      authorId: author.id,
      gameId: game.id,
      device: null,
      soc: null,
      snapshot: {
        reportType: 'pc',
        id: report.id,
        gameTitle: game.title,
        hardware: `${brand.name} Ryzen 7 7800X3D / ${brand.name} RTX 4070`,
        emulator: catalog.emulator.name,
      },
    })
  })

  it('falls back to integrated graphics when a PC Report has no GPU', async () => {
    const { brand, report } = await createPcReport({ withGpu: false })

    const subject = await repository.findReport(NotificationSubjectType.PC_LISTING, report.id)

    expect(subject?.snapshot.hardware).toBe(`${brand.name} Ryzen 7 7800X3D / Integrated Graphics`)
  })

  it('names the device and SoC of a Handheld Report', async () => {
    const author = await fixtures.createUser()
    const game = await fixtures.createGame()
    const soc = await fixtures.createSoc()
    const device = await fixtures.createDevice({ socId: soc.id })
    const catalog = await fixtures.createReportCatalog()
    const report = await fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: device.id },
      { authorId: author.id },
    )

    const subject = await repository.findReport(NotificationSubjectType.LISTING, report.id)

    expect(subject).toMatchObject({
      subjectType: NotificationSubjectType.LISTING,
      authorId: author.id,
      device: { id: device.id },
      soc: { id: soc.id },
      snapshot: { reportType: 'handheld', id: report.id, gameTitle: game.title },
    })
  })

  it.each([NotificationSubjectType.LISTING, NotificationSubjectType.PC_LISTING] as const)(
    'returns null when the %s does not exist',
    async (subjectType) => {
      await expect(repository.findReport(subjectType, randomUUID())).resolves.toBeNull()
    },
  )
})

describe('NotificationSubjectRepository.findComment', () => {
  it('maps a Handheld Report comment to its report', async () => {
    const author = await fixtures.createUser()
    const game = await fixtures.createGame()
    const device = await fixtures.createDevice()
    const catalog = await fixtures.createReportCatalog()
    const report = await fixtures.createListing(catalog, { gameId: game.id, deviceId: device.id })
    const comment = await db.comment.create({
      data: { content: 'Runs well', userId: author.id, listingId: report.id },
    })

    await expect(
      repository.findComment(NotificationSubjectType.COMMENT, comment.id),
    ).resolves.toEqual({
      id: comment.id,
      authorId: author.id,
      reportSubjectType: NotificationSubjectType.LISTING,
      reportId: report.id,
    })
  })

  it('maps a PC Report comment to its report', async () => {
    const { report } = await createPcReport({ withGpu: true })
    const author = await fixtures.createUser()
    const comment = await db.pcListingComment.create({
      data: { content: 'Runs well', userId: author.id, pcListingId: report.id },
    })

    await expect(
      repository.findComment(NotificationSubjectType.PC_COMMENT, comment.id),
    ).resolves.toEqual({
      id: comment.id,
      authorId: author.id,
      reportSubjectType: NotificationSubjectType.PC_LISTING,
      reportId: report.id,
    })
  })

  it('returns null for a comment that does not exist or was deleted', async () => {
    const { report } = await createPcReport({ withGpu: false })
    const author = await fixtures.createUser()
    const deleted = await db.pcListingComment.create({
      data: { content: 'Gone', userId: author.id, pcListingId: report.id, deletedAt: new Date() },
    })

    await expect(
      repository.findComment(NotificationSubjectType.PC_COMMENT, deleted.id),
    ).resolves.toBeNull()
    await expect(
      repository.findComment(NotificationSubjectType.COMMENT, randomUUID()),
    ).resolves.toBeNull()
  })
})
