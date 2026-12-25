import { type PcParts } from '@/app/listings/components/shared/fields/PcHardwareFields'
import { type EmulatorChoice } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { toCpuOption } from '@/features/hardware/cpu/client/hooks/useCpuOptions'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { toGpuOption } from '@/features/hardware/gpu/client/hooks/useGpuOptions'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { type RouterOutput } from '@/types/trpc'
import { parseRangeAnswer } from '@/utils/custom-fields'
import { CustomFieldType } from '@orm'
import { type PcHardware } from './pc-hardware'
import { type CustomFieldAnswers } from './report-create.types'

type StoredReports = RouterOutput['reportHistory']['lastReports']
type StoredReport = NonNullable<StoredReports[ListingType]>

type LastReportHardware =
  { kind: 'handheld'; device: DeviceChoice } | { kind: 'pc'; values: PcHardware; parts: PcParts }

export interface LastReport {
  createdAt: Date
  emulator: EmulatorChoice
  answers: CustomFieldAnswers
  hardware: LastReportHardware
}

export type LastReports = Record<ListingType, LastReport | null>

/** The newest report of each kind of the viewer. The form can start without them. */
export function useLastReports(): { reports: LastReports; isLoading: boolean } {
  const query = api.reportHistory.lastReports.useQuery(undefined, { retry: false })
  const { handheld, pc } = query.data ?? {}

  return {
    reports: {
      handheld: handheld
        ? { ...getCommon(handheld), hardware: { kind: 'handheld', device: handheld.device } }
        : null,
      pc: pc ? { ...getCommon(pc), hardware: getPcHardware(pc) } : null,
    },
    isLoading: query.isFetching,
  }
}

function getCommon(report: StoredReport): Omit<LastReport, 'hardware'> {
  return {
    createdAt: report.createdAt,
    emulator: report.emulator,
    answers: report.customFieldValues.map(({ value, customFieldDefinition }) => ({
      customFieldDefinitionId: customFieldDefinition.id,
      value: customFieldDefinition.type === CustomFieldType.RANGE ? parseRangeAnswer(value) : value,
    })),
  }
}

function getPcHardware(report: NonNullable<StoredReports['pc']>): LastReportHardware {
  return {
    kind: 'pc',
    values: {
      cpuId: report.cpu.id,
      gpuId: report.gpu?.id ?? null,
      memorySize: report.memorySize,
      os: report.os,
      osVersion: report.osVersion,
    },
    parts: { cpu: toCpuOption(report.cpu), gpu: report.gpu && toGpuOption(report.gpu) },
  }
}
