import { DEFAULT_PC_HARDWARE } from './pc-hardware'
import { type ReportDraft } from './report-draft.schemas'
import { type LastReports } from './useLastReports'
import { type ReportLink } from './useReportLink'

export function getStart(
  lastReports: LastReports,
  link: ReportLink,
): Pick<ReportDraft, 'device' | 'pcParts' | 'values'> {
  const handheld = lastReports.handheld?.hardware
  const pc = lastReports.pc?.hardware
  const lastDevice =
    handheld?.kind === 'handheld' && !link.failed.includes('deviceId') ? handheld.device : null
  const device = link.device ?? lastDevice
  // Another part means another PC, whose memory and system the last report doesn't know.
  const isLastPc =
    pc?.kind === 'pc' &&
    !link.failed.includes('cpuId') &&
    !link.failed.includes('gpuId') &&
    (!link.cpu || link.cpu.id === pc.values.cpuId) &&
    (!link.gpu || link.gpu.id === pc.values.gpuId)
  const lastPc = isLastPc ? pc : null
  const pcParts = {
    cpu: link.cpu ?? lastPc?.parts.cpu ?? null,
    gpu: link.gpu ?? lastPc?.parts.gpu ?? null,
  }

  return {
    device,
    pcParts,
    values: {
      ...(lastPc?.values ?? DEFAULT_PC_HARDWARE),
      cpuId: pcParts.cpu?.id ?? '',
      gpuId: pcParts.gpu?.id ?? null,
      gameId: '',
      deviceId: device?.id ?? '',
      emulatorId: link.emulator?.id ?? '',
      performanceId: undefined,
      notes: '',
      customFieldValues: [],
    },
  }
}
