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
    systemIds: parseArrayParam(url.getParam('systemIds')),
    emulatorIds: parseArrayParam(url.getParam('emulatorIds')),
    performanceIds: parseNumberArrayParam(url.getParam('performanceIds')),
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
