import { type z } from 'zod'
import {
  reportDetailWhere,
  type ReportViewer,
} from '@/features/reports/server/report-visibility.policy'
import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { type ReportMuteRecord } from './persistence/report-mute.prisma'
import { type ReportMuteStore } from './report-mute.store'
import { HandheldMuteStore, PcMuteStore } from './report-mute.stores'
import type { ReportMuteSchema, ReportMuteStateSchema } from '../shared/report-mute.schemas'

type SignedInViewer = ReportViewer & { id: string }

export class ReportMuteService {
  constructor(private readonly store: ReportMuteStore) {}

  async get(
    reportId: string,
    viewer: SignedInViewer,
  ): Promise<z.output<typeof ReportMuteStateSchema>> {
    const report = await this.visibleReport(reportId, viewer)
    const muted = report.notificationPrefs.some((preference) => !preference.isEnabled)
    const isNotified =
      report.authorId === viewer.id || report.comments.length > 0 || report.reports.length > 0
    return { muted, canMute: muted || isNotified }
  }

  async set(
    input: { reportId: string; muted: boolean },
    viewer: SignedInViewer,
  ): Promise<z.output<typeof ReportMuteSchema>> {
    await this.visibleReport(input.reportId, viewer)
    await this.store.save(viewer.id, input.reportId, !input.muted)
    return { muted: input.muted }
  }

  private async visibleReport(reportId: string, viewer: SignedInViewer): Promise<ReportMuteRecord> {
    const report = await this.store.find(reportDetailWhere(reportId, viewer), viewer.id)
    return report ?? ResourceError.report(this.store.reportType).notFound()
  }
}

export function createReportMuteService(
  prisma: PrismaRepositoryClient,
  reportType: ListingType,
): ReportMuteService {
  return new ReportMuteService(
    reportType === 'handheld' ? new HandheldMuteStore(prisma) : new PcMuteStore(prisma),
  )
}
