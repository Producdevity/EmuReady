import {
  reportDetailWhere,
  type ReportViewer,
} from '@/features/reports/server/report-visibility.policy'
import { type ReportBlockGuard } from '@/features/reports/shared/report-blocks'
import { AppError, ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { generateEmulatorConfig } from '@/server/utils/emulator-config/generate'
import { findEmulatorConfigType } from '@/shared/emulator-config/formats'
import { type Role } from '@orm/client'
import { assertCanRequestReportConfigs, assertCanViewReportConfig } from './report-config.policy'
import {
  HandheldConfigStore,
  PcConfigStore,
  type ReportConfigStore,
} from './report-config.repository'

interface LaunchConfigRequest {
  listingId: string
  emulatorType?: string
  packageName?: string
}

export class ReportConfigService {
  constructor(
    private readonly store: ReportConfigStore,
    private readonly blocks: Pick<ReportBlockGuard, 'assertReportVisible'>,
    private readonly developers: Pick<VerifiedDeveloperRepository, 'isVerified'>,
  ) {}

  async launchConfig(request: LaunchConfigRequest, viewer: ReportViewer) {
    const report = await this.store.find(reportDetailWhere(request.listingId, viewer))
    if (!report) return ResourceError.report(this.store.reportType).notFound()
    await this.blocks.assertReportVisible(viewer.id, report.authorId)

    const configType = findEmulatorConfigType(request.emulatorType ?? report.emulator.name)
    if (!configType) return AppError.badRequest('Unsupported emulator type')

    const config = generateEmulatorConfig({
      listingId: report.id,
      packageName: request.packageName,
      emulatorName: configType,
      customFieldValues: report.customFieldValues,
      target: 'launch',
    })
    return { content: config.serialized }
  }

  async configFile(id: string, actor: { id: string; role: Role }) {
    assertCanRequestReportConfigs(actor.role)
    const report = await this.store.find({ id, ...NOT_DELETED })
    if (!report) return ResourceError.report(this.store.reportType).notFound()
    assertCanViewReportConfig({
      role: actor.role,
      isVerifiedForEmulator: await this.developers.isVerified(actor.id, report.emulatorId),
    })

    const config = generateEmulatorConfig({
      listingId: report.id,
      emulatorName: report.emulator.name,
      customFieldValues: report.customFieldValues,
      target: 'file',
    })
    return {
      type: config.type,
      filename: config.filename,
      content: config.serialized,
      listing: {
        id: report.id,
        game: report.game.title,
        system: report.game.system.name,
        emulator: report.emulator.name,
      },
    }
  }
}

export function createReportConfigService(
  prisma: PrismaRepositoryClient,
  reportType: ListingType,
  blocks: Pick<ReportBlockGuard, 'assertReportVisible'>,
): ReportConfigService {
  const store =
    reportType === 'handheld' ? new HandheldConfigStore(prisma) : new PcConfigStore(prisma)
  return new ReportConfigService(store, blocks, new VerifiedDeveloperRepository(prisma))
}
