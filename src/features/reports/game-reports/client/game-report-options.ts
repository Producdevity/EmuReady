import { PC_OS_LABELS } from '@/data/pc-os'
import { INTEGRATED_GRAPHICS_ID } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { formatCountLabel } from '@/utils/text'
import type { SelectOption } from '@/components/ui/form/combobox/types'
import type { GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'

type HandheldFacets = GameReportFacets['handheld']
type PcFacets = GameReportFacets['pc']

function reportCount(count: number): string {
  return formatCountLabel('report', count)
}

// The SoC is part of the description, so typing a chip name finds every device that uses it.
export function deviceFacetOptions(devices: HandheldFacets['devices']): SelectOption[] {
  return devices.map((device) => ({
    id: device.id,
    name: brandedName(device),
    badgeName: device.modelName,
    description: device.soc
      ? `${device.soc.name} · ${reportCount(device.count)}`
      : reportCount(device.count),
  }))
}

export function cpuFacetOptions(cpus: PcFacets['cpus']): SelectOption[] {
  return cpus.map((cpu) => ({
    id: cpu.id,
    name: brandedName(cpu),
    badgeName: cpu.modelName,
    description: reportCount(cpu.count),
  }))
}

export function gpuFacetOptions({
  gpus,
  integratedGraphicsCount,
}: Pick<PcFacets, 'gpus' | 'integratedGraphicsCount'>): SelectOption[] {
  const options = gpus.map((gpu) => ({
    id: gpu.id,
    name: brandedName(gpu),
    badgeName: gpu.modelName,
    description: reportCount(gpu.count),
  }))
  if (integratedGraphicsCount === 0) return options
  const integrated = {
    id: INTEGRATED_GRAPHICS_ID,
    name: graphicsLabel(null),
    description: reportCount(integratedGraphicsCount),
  }
  return [integrated, ...options]
}

export function osFacetOptions(os: PcFacets['os']): SelectOption[] {
  return os.map((entry) => ({
    id: entry.os,
    name: PC_OS_LABELS[entry.os],
    description: reportCount(entry.count),
  }))
}

export function emulatorFacetOptions(emulators: HandheldFacets['emulators']): SelectOption[] {
  return emulators.map((emulator) => ({
    id: emulator.id,
    name: emulator.name,
    description: reportCount(emulator.count),
  }))
}

export function performanceFacetOptions(
  performance: HandheldFacets['performance'],
): SelectOption[] {
  return performance.map((scale) => ({
    id: String(scale.id),
    name: scale.label,
    description: reportCount(scale.count),
  }))
}

export function namesOf(options: SelectOption[], ids: string[]): string[] {
  const names = new Map(options.map((option) => [option.id, option.name]))
  return ids.flatMap((id) => names.get(id) ?? [])
}
