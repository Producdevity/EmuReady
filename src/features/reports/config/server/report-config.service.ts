import { type ReportBlockGuard } from '@/features/reports/shared/report-blocks'
import { AppError, ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import {
  assertCanRequestReportConfigs,
  assertCanViewReportConfig,
} from '@/server/policies/report-config.policy'
import { reportDetailWhere, type ReportViewer } from '@/server/policies/report-visibility.policy'
import { generateEmulatorConfig } from '@/server/utils/emulator-config/generate'
import { findEmulatorConfigType } from '@/shared/emulator-config/formats'
import { type Role } from '@orm/client'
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
  ) {}

  /** The config the app starts a game with, for reports the viewer may open. */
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

  /** The config file for admins, and for developers verified for the report's emulator. */
  async configFile(id: string, actor: { id: string; role: Role }) {
    assertCanRequestReportConfigs(actor.role)
    const report = await this.store.find({ id })
    if (!report) return ResourceError.report(this.store.reportType).notFound()
    assertCanViewReportConfig({
      role: actor.role,
      isVerifiedForEmulator: await this.store.isVerifiedDeveloper(actor.id, report.emulatorId),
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
  return new ReportConfigService(store, blocks)
}
