import { DEFAULT_PC_HARDWARE } from './pc-hardware'
import { type ReportDraft } from './report-draft.schemas'
import { type LastReports } from './useLastReports'

/** A new report starts on the hardware of the last one of its kind. */
export function getStart(
  lastReports: LastReports,
): Pick<ReportDraft, 'device' | 'pcParts' | 'values'> {
  const handheld = lastReports.handheld?.hardware
  const pc = lastReports.pc?.hardware
  const device = handheld?.kind === 'handheld' ? handheld.device : null
  const lastPc = pc?.kind === 'pc' ? pc : null

  return {
    device,
    pcParts: lastPc?.parts ?? { cpu: null, gpu: null },
    values: {
      ...(lastPc?.values ?? DEFAULT_PC_HARDWARE),
      gameId: '',
      deviceId: device?.id ?? '',
      emulatorId: '',
      performanceId: undefined,
      notes: '',
      customFieldValues: [],
    },
  }
}
