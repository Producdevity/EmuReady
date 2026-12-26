import {
  type HandheldRow,
  type PcRow,
} from '@/features/reports/browse/shared/browse-reports.schemas'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { type ReportColumnKey } from './report-columns'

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

/** The name of a report on a phone and the lines below it. */
export function getCardFacts(report: ReportRow, same: ReportColumnKey[]) {
  const hardware = getHardware(report)
  if (!same.includes('game')) {
    return {
      hasCover: true,
      title: report.game.title,
      details: [hardware.name, `${report.game.system.name}, ${report.emulator.name}`],
    }
  }
  const emulator = [report.emulator.name, getEmulatorVersion(report)].filter(Boolean).join(' ')
  if (same.includes('device')) return { hasCover: false, title: emulator, details: [] }
  if (same.includes('gpu')) {
    return { hasCover: false, title: hardware.detail ?? 'Unknown', details: [emulator] }
  }
  return { hasCover: false, title: hardware.name, details: [emulator] }
}
