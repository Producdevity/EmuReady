import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReportAdminEditService } from '@/features/reports/approval/server/report-admin-edit.service'
import { ReportApprovalRepository } from '@/features/reports/approval/server/report-approval.repository'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, CustomFieldType, PcOs, Role, type User } from '@orm/client'
import {
  catalog,
  createHandheldReport,
  createPcReport,
  createUser,
  db,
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

const service = new ReportAdminEditService(new ReportApprovalRepository(db))

interface Answer {
  customFieldDefinitionId: string
  value: string | boolean | null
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
})
