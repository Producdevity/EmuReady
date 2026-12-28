import { type z } from 'zod'
import { reportHref } from '@/data/report-kinds'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { type PublicUserProfileOutputSchema } from './user-output.schemas'

type VotedReport = z.output<
  typeof PublicUserProfileOutputSchema
>['votes']['items'][number]['report']

export function votedReportHref(report: VotedReport) {
  return reportHref(report.reportType, report.id)
}

export function votedReportHardware(report: VotedReport) {
  if (report.reportType === 'handheld') {
    return brandedName(report.device)
  }
  return `${brandedName(report.cpu)} / ${graphicsLabel(report.gpu)}`
}
