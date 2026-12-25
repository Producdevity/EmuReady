import { type PcParts } from '@/app/listings/components/shared/fields/PcHardwareFields'
import { type EmulatorChoice } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { toCpuOption } from '@/features/hardware/cpu/client/hooks/useCpuOptions'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { toGpuOption } from '@/features/hardware/gpu/client/hooks/useGpuOptions'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { parseRangeAnswer } from '@/utils/custom-fields'
import { CustomFieldType } from '@orm'
import { type PcHardware } from './pc-hardware'
import { type CustomFieldAnswers } from './report-create.types'

const NEWEST_OWN = {
  myListings: true,
  limit: 1,
  sortField: 'createdAt',
  sortDirection: 'desc',
} as const

type LastReportHardware =
  { kind: 'handheld'; device: DeviceChoice } | { kind: 'pc'; values: PcHardware; parts: PcParts }

export interface LastReport {
  createdAt: Date
  emulator: EmulatorChoice
  answers: CustomFieldAnswers
  hardware: LastReportHardware
}

export type LastReports = Record<ListingType, LastReport | null>

/** The newest report of the viewer. The form can start without it, so nothing is tried twice. */
export function useLastReport(reportType: ListingType): {
  report: LastReport | null
  isLoading: boolean
} {
  const isHandheld = reportType === 'handheld'
  const handhelds = api.listings.get.useQuery(NEWEST_OWN, { enabled: isHandheld, retry: false })
  const pcs = api.pcListings.get.useQuery(NEWEST_OWN, { enabled: !isHandheld, retry: false })
  const handheld = api.listings.byId.useQuery(
    { id: handhelds.data?.listings[0]?.id ?? '' },
    { enabled: Boolean(handhelds.data?.listings[0]), retry: false },
  )
  const pc = api.pcListings.byId.useQuery(
    { id: pcs.data?.pcListings[0]?.id ?? '' },
    { enabled: Boolean(pcs.data?.pcListings[0]), retry: false },
  )
  const report = isHandheld ? handheld.data : pc.data
  const emulator = api.emulators.byId.useQuery(
    { id: report?.emulatorId ?? '' },
    { enabled: Boolean(report), retry: false },
  )

  if (!report || !emulator.data) {
    return {
      report: null,
      isLoading: [handhelds, pcs, handheld, pc, emulator].some((query) => query.isLoading),
    }
  }

  const answers: CustomFieldAnswers = report.customFieldValues.map((answer) => ({
    customFieldDefinitionId: answer.customFieldDefinition.id,
    value:
      answer.customFieldDefinition.type === CustomFieldType.RANGE
        ? parseRangeAnswer(answer.value)
        : answer.value,
  }))
  const hardware: LastReportHardware =
    'device' in report
      ? { kind: 'handheld', device: report.device }
      : {
          kind: 'pc',
          values: {
            cpuId: report.cpu.id,
            gpuId: report.gpu?.id ?? null,
            memorySize: report.memorySize,
            os: report.os,
            osVersion: report.osVersion,
          },
          parts: {
            cpu: toCpuOption(report.cpu),
            gpu: report.gpu ? toGpuOption(report.gpu) : null,
          },
        }

  return {
    report: { createdAt: report.createdAt, emulator: emulator.data, answers, hardware },
    isLoading: false,
  }
}
