import { REPORT_FILTERS } from '@/features/reports/list/shared/report-links'
import { parseArrayParam, parseNumberArrayParam } from '@/utils/parse-params'
import { useUrlFilterState } from './useUrlFilterState'

interface Config<TSortField extends string> {
  storageKey: string
  maxLimit: number
  sortFields: readonly TSortField[]
}

export function useReportListState<TSortField extends string>(config: Config<TSortField>) {
  const url = useUrlFilterState(config)

  return {
    ...url,
    systemIds: parseArrayParam(url.getParam(REPORT_FILTERS.system)),
    emulatorIds: parseArrayParam(url.getParam(REPORT_FILTERS.emulator)),
    performanceIds: parseNumberArrayParam(url.getParam(REPORT_FILTERS.performance)),
    setSystemIds: (values: string[]) => {
      url.updateFilters({ systemIds: values })
    },
    setEmulatorIds: (values: string[]) => {
      url.updateFilters({ emulatorIds: values })
    },
    setPerformanceIds: (values: number[]) => {
      url.updateFilters({ performanceIds: values })
    },
    clearFilters: () => {
      url.updateFilters({ systemIds: [], emulatorIds: [], performanceIds: [], search: null })
    },
  }
}

export type ReportListState<TSortField extends string> = ReturnType<
  typeof useReportListState<TSortField>
>

export type ReportListParams = Pick<ReportListState<string>, 'getParam' | 'updateFilters'>
