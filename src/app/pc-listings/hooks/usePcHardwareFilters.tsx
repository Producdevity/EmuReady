import { Cpu, HardDrive, MemoryStick, Monitor } from 'lucide-react'
import PcHardwareFilterFields from '@/app/pc-listings/components/PcHardwareFilterFields'
import {
  createHardwareFilterHandler,
  type ReportHardwareFilters,
  type ReportListParams,
  selectedCountItem,
} from '@/features/reports/list/client'
import { REPORT_FILTERS } from '@/features/reports/list/shared/report-links'
import { parseArrayParam } from '@/utils/parse-params'
import { PcOs } from '@orm'

function isPcOs(value: string): value is PcOs {
  return Object.values(PcOs).some((os) => os === value)
}

function memoryParam(value: string | null): number | null {
  const memory = Number(value)
  return value && Number.isSafeInteger(memory) && memory > 0 ? memory : null
}

function memoryLabel(min: number | null, max: number | null): string {
  if (min !== null && max !== null) return `${min}GB - ${max}GB`
  return min !== null ? `Min: ${min}GB` : `Max: ${max}GB`
}

export function usePcHardwareFilters(params: ReportListParams) {
  const cpuIds = parseArrayParam(params.getParam(REPORT_FILTERS.cpu))
  const gpuIds = parseArrayParam(params.getParam(REPORT_FILTERS.gpu))
  const osValues = parseArrayParam(params.getParam('os')).filter(isPcOs)
  const minMemory = memoryParam(params.getParam('minMemory'))
  const maxMemory = memoryParam(params.getParam('maxMemory'))
  const hasMemory = minMemory !== null || maxMemory !== null

  const filters: ReportHardwareFilters = {
    fields: (
      <PcHardwareFilterFields
        cpuIds={cpuIds}
        gpuIds={gpuIds}
        osValues={osValues}
        minMemory={minMemory}
        maxMemory={maxMemory}
        onCpuChange={createHardwareFilterHandler('pc', 'cpu', (values) =>
          params.updateFilters({ cpuIds: values }),
        )}
        onGpuChange={createHardwareFilterHandler('pc', 'gpu', (values) =>
          params.updateFilters({ gpuIds: values }),
        )}
        onOsChange={createHardwareFilterHandler('pc', 'os', (values) =>
          params.updateFilters({ os: values }),
        )}
        onMinMemoryChange={(value) => params.updateFilters({ minMemory: value })}
        onMaxMemoryChange={(value) => params.updateFilters({ maxMemory: value })}
      />
    ),
    badges: [
      {
        key: 'cpus',
        count: cpuIds.length,
        icon: <Cpu className="w-4 h-4" />,
        cardBgClass: 'bg-green-100 dark:bg-green-900/30',
        iconColorClass: 'text-green-600 dark:text-green-400',
        badgeBgClass: 'bg-green-500',
        delay: 0.1,
      },
      {
        key: 'gpus',
        count: gpuIds.length,
        icon: <HardDrive className="w-4 h-4" />,
        cardBgClass: 'bg-blue-100 dark:bg-blue-900/30',
        iconColorClass: 'text-blue-600 dark:text-blue-400',
        badgeBgClass: 'bg-blue-500',
        delay: 0.15,
      },
      {
        key: 'os',
        count: osValues.length,
        icon: <Monitor className="w-4 h-4" />,
        cardBgClass: 'bg-teal-100 dark:bg-teal-900/30',
        iconColorClass: 'text-teal-600 dark:text-teal-400',
        badgeBgClass: 'bg-teal-500',
        delay: 0.15,
      },
      {
        key: 'memory',
        count: hasMemory ? 1 : 0,
        icon: <MemoryStick className="w-4 h-4" />,
        cardBgClass: 'bg-pink-100 dark:bg-pink-900/30',
        iconColorClass: 'text-pink-600 dark:text-pink-400',
        badgeBgClass: 'bg-pink-500',
        delay: 0.15,
      },
    ],
    activeItems: [
      ...selectedCountItem('cpus', 'CPUs', cpuIds, 'bg-green-500'),
      ...selectedCountItem('gpus', 'GPUs', gpuIds, 'bg-purple-500'),
      ...selectedCountItem('os', 'Operating Systems', osValues, 'bg-teal-500'),
      ...(hasMemory
        ? [
            {
              key: 'memory',
              content: `Memory: ${memoryLabel(minMemory, maxMemory)}`,
              colorClass: 'bg-pink-500',
            },
          ]
        : []),
    ],
    clear: () => {
      params.updateFilters({ cpuIds: [], gpuIds: [], os: [], minMemory: null, maxMemory: null })
    },
  }

  return {
    filters,
    cpuIds,
    gpuIds,
    osFilter: osValues,
    memoryMin: minMemory ?? undefined,
    memoryMax: maxMemory ?? undefined,
  }
}
