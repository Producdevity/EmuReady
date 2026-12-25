import { type AdminColumn } from '@/components/admin'
import { PC_OS_LABELS } from '@/data/pc-os'
import { osName } from '@/features/reports/game-reports/shared/game-report-hardware'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { type PcOs } from '@orm'

interface Hardware {
  modelName: string
  brand: { name: string }
}

interface HandheldReport {
  device: Hardware & { soc?: { name: string } | null }
}

interface PcReport {
  cpu: Hardware
  gpu: Hardware | null
  memorySize: number
  os: PcOs
  osVersion: string
}

export const HANDHELD_COLUMNS: AdminColumn<HandheldReport>[] = [
  {
    key: 'device',
    label: 'Device',
    width: 9,
    grow: 1.1,
    sortField: 'device',
    inRow: 'detail',
    render: ({ device }) => (
      <>
        {brandedName(device)}
        {device.soc && <span className="block text-sm text-soft">{device.soc.name}</span>}
      </>
    ),
  },
]

export const PC_COLUMNS: AdminColumn<PcReport>[] = [
  {
    key: 'gpu',
    label: 'Graphics card',
    width: 9,
    grow: 1.1,
    sortField: 'gpu',
    inRow: 'detail',
    render: (report) => graphicsLabel(report.gpu),
  },
  {
    key: 'cpu',
    label: 'Processor',
    width: 9,
    grow: 1,
    sortField: 'cpu',
    isOptional: true,
    render: (report) => brandedName(report.cpu),
  },
]

/** Not every list can be sorted by it. */
export const PC_MEMORY_COLUMN: AdminColumn<PcReport> = {
  key: 'memory',
  label: 'Memory and system',
  width: 9,
  grow: 0.8,
  sortField: 'memorySize',
  isOptional: true,
  render: (report) =>
    `${report.memorySize} GB, ${osName(PC_OS_LABELS[report.os], report.osVersion)}`,
}
