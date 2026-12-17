import { type ReportBlockGuard } from '@/features/reports/shared/report-blocks'
import { AppError, ResourceError } from '@/lib/errors'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { reportDetailWhere, type ReportViewer } from '@/server/policies/report-visibility.policy'
import { generateEmulatorConfig } from '@/server/utils/emulator-config/generate'
import { findEmulatorConfigType } from '@/shared/emulator-config/formats'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm/client'
import { ReportConfigRepository } from './report-config.repository'

interface LaunchConfigRequest {
  listingId: string
  emulatorType?: string
  packageName?: string
}

export class ReportConfigService {
  constructor(
    private readonly repository: ReportConfigRepository,
    private readonly blocks: Pick<ReportBlockGuard, 'assertReportVisible'>,
  ) {}

  /** The config the app starts a game with, for reports the viewer may open. */
  async launchConfig(request: LaunchConfigRequest, viewer: ReportViewer) {
    const report = await this.repository.handheld(reportDetailWhere(request.listingId, viewer))
    if (!report) return ResourceError.listing.notFound()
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
    const isAdmin = roleIncludesRole(actor.role, Role.ADMIN)
    if (!isAdmin && !roleIncludesRole(actor.role, Role.DEVELOPER)) {
      return ResourceError.listing.requiresAdminOrDeveloper()
    }

    const report = await this.repository.handheld({ id })
    if (!report) return ResourceError.listing.notFound()
    if (!isAdmin && !(await this.repository.isVerifiedDeveloper(actor.id, report.emulatorId))) {
      return ResourceError.listing.mustBeVerifiedToViewConfigs()
    }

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
  blocks: Pick<ReportBlockGuard, 'assertReportVisible'>,
): ReportConfigService {
  return new ReportConfigService(new ReportConfigRepository(prisma), blocks)
}
