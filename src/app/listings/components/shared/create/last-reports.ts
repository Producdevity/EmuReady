import { type PcParts } from '@/app/listings/components/shared/fields/PcHardwareFields'
import { type EmulatorChoice } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { toCpuOption } from '@/features/hardware/cpu/client/hooks/useCpuOptions'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { toGpuOption } from '@/features/hardware/gpu/client/hooks/useGpuOptions'
import {
  createLastEmulatorSettings,
  getReusableEmulatorSettings,
} from '@/features/reports/last-settings/shared/settings'
import { type ListingType } from '@/schemas/common'
import { type RouterOutput } from '@/types/trpc'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { parseRangeAnswer } from '@/utils/custom-fields'
import { CustomFieldType } from '@orm'
import { type PcHardware } from './pc-hardware'
import { type CustomFieldAnswers } from './report-create.types'

type StoredReports = RouterOutput['reportHistory']['lastReports']
type StoredReport = NonNullable<StoredReports[ListingType]>

type LastReportHardware =
  { kind: 'handheld'; device: DeviceChoice } | { kind: 'pc'; values: PcHardware; parts: PcParts }

interface LastReport {
  createdAt: Date
  emulator: EmulatorChoice
  answers: CustomFieldAnswers
  hardware: LastReportHardware
}

export type LastReports = Record<ListingType, LastReport | null>

export const NO_LAST_REPORTS: LastReports = { handheld: null, pc: null }

export function toLastReports({ handheld, pc }: StoredReports): LastReports {
  return {
    handheld: handheld && {
      ...getCommon(handheld),
      hardware: { kind: 'handheld', device: handheld.device },
    },
    pc: pc && { ...getCommon(pc), hardware: getPcHardware(pc) },
  }
}

export function getLastSettings(
  report: LastReport | null,
  emulatorId: string | undefined,
  fields: readonly CustomFieldDefinitionWithOptions[],
): CustomFieldAnswers {
  if (!report || report.emulator.id !== emulatorId) return []
  return getReusableEmulatorSettings(createLastEmulatorSettings(report.answers), fields)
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
