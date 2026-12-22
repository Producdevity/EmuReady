import { afterEach, describe, expect, it, vi } from 'vitest'
import { createReportAdminEditService } from '@/features/reports/approval/server/report-admin-edit.service'
import { UpdatePcReportAdminSchema } from '@/features/reports/approval/shared/report-admin-edit.schemas'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, CustomFieldType, PcOs, Role, type User } from '@orm/client'
import {
  catalog,
  createHandheldReport,
  createPcReport,
  createUser,
  db,
  nextId,
  setupNotificationDatabase,
} from './notifications.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

setupNotificationDatabase()

afterEach(async () => {
  const customFieldDefinition = { emulatorId: catalog().emulator.id }
  await db.listingCustomFieldValue.deleteMany({ where: { customFieldDefinition } })
  await db.pcListingCustomFieldValue.deleteMany({ where: { customFieldDefinition } })
  await db.customFieldDefinition.deleteMany({ where: customFieldDefinition })
})

const service = createReportAdminEditService(db)

interface Answer {
  customFieldDefinitionId: string
  value: string | boolean | null
}

type SavedAnswer = Answer & { value: string }

function createSelectField(name: string) {
  return db.customFieldDefinition.create({
    data: {
      emulatorId: catalog().emulator.id,
      name,
      label: name,
      type: CustomFieldType.SELECT,
      options: [{ value: 'vulkan', label: 'Vulkan' }],
    },
  })
}

function createRequiredField(name: string) {
  return db.customFieldDefinition.create({
    data: {
      emulatorId: catalog().emulator.id,
      name,
      label: name,
      type: CustomFieldType.BOOLEAN,
      isRequired: true,
    },
  })
}

const reportTypes = [
  {
    name: 'handheld',
    create: async (author: User) =>
      (await createHandheldReport(author, ApprovalStatus.APPROVED)).listing,
    edit: async (id: string, actor: User, customFieldValues?: Answer[]) => {
      const report = await db.listing.findUniqueOrThrow({ where: { id } })
      return service.updateHandheld(
        {
          id,
          gameId: report.gameId,
          deviceId: report.deviceId,
          emulatorId: report.emulatorId,
          performanceId: report.performanceId,
          status: report.status,
          notes: 'Corrected',
          customFieldValues,
        },
        { id: actor.id, role: actor.role, permissions: [PERMISSIONS.APPROVE_LISTINGS] },
      )
    },
    read: (id: string) =>
      db.listing.findUniqueOrThrow({ where: { id }, include: { customFieldValues: true } }),
    saveAnswer: (id: string, answer: SavedAnswer) =>
      db.listingCustomFieldValue.create({ data: { listingId: id, ...answer } }),
  },
  {
    name: 'PC',
    create: async (author: User) => (await createPcReport(author)).pcListing,
    edit: async (id: string, actor: User, customFieldValues?: Answer[]) => {
      const report = await db.pcListing.findUniqueOrThrow({ where: { id } })
      return service.updatePc(
        {
          id,
          gameId: report.gameId,
          cpuId: report.cpuId,
          gpuId: report.gpuId,
          emulatorId: report.emulatorId,
          performanceId: report.performanceId,
          memorySize: report.memorySize,
          os: PcOs.WINDOWS,
          osVersion: '11',
          status: report.status,
          notes: 'Corrected',
          customFieldValues,
        },
        { id: actor.id, role: actor.role, permissions: [PERMISSIONS.APPROVE_LISTINGS] },
      )
    },
    read: (id: string) =>
      db.pcListing.findUniqueOrThrow({ where: { id }, include: { customFieldValues: true } }),
    saveAnswer: (id: string, answer: SavedAnswer) =>
      db.pcListingCustomFieldValue.create({ data: { pcListingId: id, ...answer } }),
  },
]

describe.each(reportTypes)('moderator edits of a $name report', (reportType) => {
  it('can correct a report that is older than a required setting', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const moderator = await createUser('moderator', Role.MODERATOR)
    const report = await reportType.create(author)
    const field = await createRequiredField('Docked mode')

    await reportType.edit(report.id, moderator, [
      { customFieldDefinitionId: field.id, value: null },
    ])

    expect(await reportType.read(report.id)).toMatchObject({
      notes: 'Corrected',
      customFieldValues: [],
    })
  })

  it('cannot take away the answer to a required setting', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const moderator = await createUser('moderator', Role.MODERATOR)
    const report = await reportType.create(author)
    const field = await createRequiredField('Docked mode')
    const answer = { customFieldDefinitionId: field.id, value: false }
    await reportType.edit(report.id, moderator, [answer])

    for (const answers of [[], [{ ...answer, value: null }]]) {
      await expect(reportType.edit(report.id, moderator, answers)).rejects.toThrow('Docked mode')
    }
    await reportType.edit(report.id, moderator)

    expect((await reportType.read(report.id)).customFieldValues).toMatchObject([answer])
  })

  it('replaces the saved answers, and clears them when given none', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const moderator = await createUser('moderator', Role.MODERATOR)
    const report = await reportType.create(author)
    const renderer = await createSelectField('Renderer')
    const backend = await createSelectField('Backend')
    const answer = { customFieldDefinitionId: backend.id, value: 'vulkan' }
    await reportType.saveAnswer(report.id, {
      customFieldDefinitionId: renderer.id,
      value: 'vulkan',
    })

    await reportType.edit(report.id, moderator, [answer])
    const replaced = await reportType.read(report.id)
    await reportType.edit(report.id, moderator, [])
    const cleared = await reportType.read(report.id)

    expect(replaced.customFieldValues).toMatchObject([answer])
    expect(cleared.customFieldValues).toEqual([])
  })

  it('refuses an answer that is not one of the options', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const moderator = await createUser('moderator', Role.MODERATOR)
    const report = await reportType.create(author)
    const field = await createSelectField('Renderer')

    await expect(
      reportType.edit(report.id, moderator, [
        { customFieldDefinitionId: field.id, value: 'OpenGL' },
      ]),
    ).rejects.toThrow('Renderer')

    expect((await reportType.read(report.id)).customFieldValues).toEqual([])
  })

  it('keeps an older answer that the options no longer include', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const moderator = await createUser('moderator', Role.MODERATOR)
    const report = await reportType.create(author)
    const field = await createSelectField('Renderer')
    const answer = { customFieldDefinitionId: field.id, value: 'OpenGL' }
    await reportType.saveAnswer(report.id, answer)

    await reportType.edit(report.id, moderator, [answer])

    expect(await reportType.read(report.id)).toMatchObject({
      notes: 'Corrected',
      customFieldValues: [answer],
    })
  })

  it('refuses an answer to a setting of another emulator', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const moderator = await createUser('moderator', Role.MODERATOR)
    const report = await reportType.create(author)
    const emulator = await db.emulator.create({ data: { name: nextId() } })
    const field = await db.customFieldDefinition.create({
      data: {
        emulatorId: emulator.id,
        name: 'vsync',
        label: 'VSync',
        type: CustomFieldType.BOOLEAN,
      },
    })

    await expect(
      reportType.edit(report.id, moderator, [{ customFieldDefinitionId: field.id, value: true }]),
    ).rejects.toThrow('Invalid custom field definition ID')
  })
})

describe('moderator edits of a PC report GPU', () => {
  it('clears the GPU when the field is left empty', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const moderator = await createUser('moderator', Role.MODERATOR)
    const { pcListing } = await createPcReport(author)
    const gpu = await db.gpu.create({
      data: { brandId: catalog().pcBrand.id, modelName: 'RTX 4070' },
    })
    await db.pcListing.update({ where: { id: pcListing.id }, data: { gpuId: gpu.id } })

    try {
      await service.updatePc(
        UpdatePcReportAdminSchema.parse({
          id: pcListing.id,
          gameId: pcListing.gameId,
          cpuId: pcListing.cpuId,
          emulatorId: pcListing.emulatorId,
          performanceId: pcListing.performanceId,
          memorySize: pcListing.memorySize,
          os: PcOs.WINDOWS,
          osVersion: '11',
          status: pcListing.status,
        }),
        { id: moderator.id, role: moderator.role, permissions: [PERMISSIONS.APPROVE_LISTINGS] },
      )

      expect(await db.pcListing.findUniqueOrThrow({ where: { id: pcListing.id } })).toMatchObject({
        gpuId: null,
      })
    } finally {
      await db.pcListing.update({ where: { id: pcListing.id }, data: { gpuId: null } })
      await db.gpu.delete({ where: { id: gpu.id } })
    }
  })
})
