import { type z } from 'zod'
import {
  reportDetailWhere,
  type ReportViewer,
} from '@/features/reports/server/report-visibility.policy'
import { type ReportBlockGuard } from '@/features/reports/shared/report-blocks'
import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { type PrismaClient } from '@orm/client'
import { type ReportMuteRecord } from './persistence/report-mute.prisma'
import { type ReportMuteStore } from './report-mute.store'
import { HandheldMuteStore, PcMuteStore } from './report-mute.stores'
import type { ReportMuteStateSchema } from '@/features/reports/mute/shared/report-mute.schemas'

type SignedInViewer = ReportViewer & { id: string }
type ReportMuteState = z.output<typeof ReportMuteStateSchema>
type MuteBlockGuard = Pick<ReportBlockGuard, 'assertReportVisible'>

export class ReportMuteService {
  constructor(
    private readonly store: ReportMuteStore,
    private readonly blocks: MuteBlockGuard,
  ) {}

  async get(reportId: string, viewer: SignedInViewer): Promise<ReportMuteState> {
    const report = await this.visibleReport(reportId, viewer)
    const muted = report.notificationPrefs.some((preference) => !preference.isEnabled)
    return muteState(report, viewer.id, muted)
  }

  async set(
    input: { reportId: string; muted: boolean },
    viewer: SignedInViewer,
  ): Promise<ReportMuteState> {
    const report = await this.visibleReport(input.reportId, viewer)
    await this.store.save(viewer.id, input.reportId, !input.muted)
    return muteState(report, viewer.id, input.muted)
  }

  private async visibleReport(reportId: string, viewer: SignedInViewer): Promise<ReportMuteRecord> {
    const report = await this.store.find(reportDetailWhere(reportId, viewer), viewer.id)
    if (!report) return ResourceError.report(this.store.reportType).notFound()
    await this.blocks.assertReportVisible(viewer.id, report.authorId)
    return report
  }
}

export type ReportMuteServiceFactory = (
  prisma: PrismaClient,
  reportType: ListingType,
) => ReportMuteService

function muteState(report: ReportMuteRecord, viewerId: string, muted: boolean): ReportMuteState {
  const isNotified =
    report.authorId === viewerId || report.comments.length > 0 || report.reports.length > 0
  return { muted, canMute: muted || isNotified }
}

export function createReportMuteService(
  prisma: PrismaRepositoryClient,
  reportType: ListingType,
  blocks: MuteBlockGuard,
): ReportMuteService {
  return new ReportMuteService(
    reportType === 'handheld' ? new HandheldMuteStore(prisma) : new PcMuteStore(prisma),
    blocks,
  )
}
