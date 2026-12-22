import { type z } from 'zod'
import {
  type CreateHandheldReportSchema,
  type CreatePcReportSchema,
} from '@/features/reports/create/shared/report-create.schemas'
import { AppError, ResourceError } from '@/lib/errors'
import { canUserAutoApprove, TrustService } from '@/lib/trust/service'
import { recordReportPublished } from '@/server/notifications/events/report-events'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { toCustomFieldValueRows } from '@/server/utils/prisma-json'
import { validateCustomFields } from '@/server/utils/validate-custom-fields'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { ApprovalStatus, TrustAction } from '@orm'
import { type Prisma, type Role } from '@orm/client'
import { CREATED_HANDHELD_SELECT, CREATED_PC_SELECT } from './persistence/report-create.prisma'
import { initialReview } from './report-create.policy'

interface Author {
  id: string
  role: Role
}

export type CreateReportInput =
  | { reportType: 'handheld'; author: Author; report: z.output<typeof CreateHandheldReportSchema> }
  | { reportType: 'pc'; author: Author; report: z.output<typeof CreatePcReportSchema> }

export class ReportCreateRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  create(input: CreateReportInput) {
    return this.inTransaction(async (tx) => {
      await assertReferencesExist(tx, input)
      await validateCustomFields(tx, input.report.emulatorId, input.report.customFieldValues)
      const review = initialReview({
        authorId: input.author.id,
        role: input.author.role,
        trusted: await canUserAutoApprove(input.author.id, tx),
        now: new Date(),
      })
      const common = {
        gameId: input.report.gameId,
        emulatorId: input.report.emulatorId,
        performanceId: input.report.performanceId,
        notes: input.report.notes?.trim() ?? null,
        authorId: input.author.id,
        successRate: calculateWilsonScore(0, 0),
        ...review,
      }
      const answers = toCustomFieldValueRows(input.report.customFieldValues)

      const created =
        input.reportType === 'handheld'
          ? {
              reportType: input.reportType,
              ...(await tx.listing.create({
                data: {
                  ...common,
                  deviceId: input.report.deviceId,
                  customFieldValues: { createMany: { data: answers } },
                },
                select: CREATED_HANDHELD_SELECT,
              })),
            }
          : {
              reportType: input.reportType,
              ...(await tx.pcListing.create({
                data: {
                  ...common,
                  cpuId: input.report.cpuId,
                  gpuId: input.report.gpuId ?? null,
                  memorySize: input.report.memorySize,
                  os: input.report.os,
                  osVersion: input.report.osVersion,
                  customFieldValues: { createMany: { data: answers } },
                },
                select: CREATED_PC_SELECT,
              })),
            }

      await TrustService.inTransaction(tx).logAction({
        userId: input.author.id,
        action: TrustAction.LISTING_CREATED,
        metadata:
          created.reportType === 'handheld'
            ? { listingId: created.id }
            : { pcListingId: created.id },
      })
      if (created.status === ApprovalStatus.APPROVED) {
        await recordReportPublished(tx, {
          reportType: input.reportType,
          reportId: created.id,
          actorId: input.author.id,
        })
      }
      return created
    })
  }
}

async function assertReferencesExist(tx: Prisma.TransactionClient, input: CreateReportInput) {
  const [game, emulator, performance] = await Promise.all([
    tx.game.findUnique({ where: { id: input.report.gameId }, select: { systemId: true } }),
    tx.emulator.findUnique({
      where: { id: input.report.emulatorId },
      select: { systems: { select: { id: true } } },
    }),
    tx.performanceScale.findUnique({
      where: { id: input.report.performanceId },
      select: { id: true },
    }),
  ])
  if (!game) return ResourceError.game.notFound()
  if (!emulator) return ResourceError.emulator.notFound()
  if (!performance) return ResourceError.performanceScale.notFound()
  if (!emulator.systems.some((system) => system.id === game.systemId)) {
    return AppError.badRequest("The selected emulator does not support this game's system")
  }

  if (input.reportType === 'handheld') {
    const device = await tx.device.findUnique({
      where: { id: input.report.deviceId },
      select: { id: true },
    })
    if (!device) return ResourceError.device.notFound()
    return
  }

  const gpuId = input.report.gpuId
  const [cpu, gpu] = await Promise.all([
    tx.cpu.findUnique({ where: { id: input.report.cpuId }, select: { id: true } }),
    gpuId ? tx.gpu.findUnique({ where: { id: gpuId }, select: { id: true } }) : null,
  ])
  if (!cpu) return ResourceError.cpu.notFound()
  if (gpuId && !gpu) return ResourceError.gpu.notFound()
}
