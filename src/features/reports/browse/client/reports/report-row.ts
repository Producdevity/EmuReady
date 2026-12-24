import {
  type HandheldRow,
  type PcRow,
} from '@/features/reports/browse/shared/browse-reports.schemas'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'

export type ReportRow = HandheldRow | PcRow

/** The hardware people look for first, and what it runs on. */
export function getHardware(report: ReportRow): { name: string; detail: string | null } {
  return 'device' in report
    ? { name: brandedName(report.device), detail: report.device.soc?.name ?? null }
    : { name: graphicsLabel(report.gpu), detail: brandedName(report.cpu) }
}

export function getEmulatorVersion(report: ReportRow): string | null {
  return report.emulatorVersion?.trim() || null
}
