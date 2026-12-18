import { type z } from 'zod'
import { type PublicUserProfileOutputSchema } from './user-output.schemas'

type VotedReport = z.output<
  typeof PublicUserProfileOutputSchema
>['votes']['items'][number]['report']

export function votedReportHref(report: VotedReport) {
  return report.reportType === 'pc' ? `/pc-listings/${report.id}` : `/listings/${report.id}`
}

export function votedReportHardware(report: VotedReport) {
  if (report.reportType === 'handheld') {
    return [report.device.brand.name, report.device.modelName].join(' ')
  }
  const cpu = [report.cpu.brand.name, report.cpu.modelName].join(' ')
  return report.gpu ? `${cpu} / ${report.gpu.brand.name} ${report.gpu.modelName}` : cpu
}
