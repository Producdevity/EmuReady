import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { readFilters, writeFilters } from '@/features/reports/browse/shared/address/filter-address'
import { type ReportFilters } from '@/features/reports/browse/shared/report-filters.schemas'
import useDebouncedValue from '@/hooks/useDebouncedValue'
import { type Address } from './useAddress'

const RESULTS_DELAY_MS = 250
const ADDRESS_DELAY_MS = 1000

interface Draft {
  params: URLSearchParams
  filters: ReportFilters
}

/**
 * The filters in the address. Typing and moving the slider show at once, reach the results after a
 * short pause, and become one step in the history when they end.
 */
export function useFilterState(address: Address, type: ReportFilters['type']) {
  const { params, change: changeAddress } = address
  const written = useMemo(() => readFilters(params, type), [params, type])
  const [draft, setDraft] = useState<Draft | null>(null)
  const pending = useRef<{ filters: ReportFilters; timer: ReturnType<typeof setTimeout> } | null>(
    null,
  )

  // Another address, such as after Back, ends the draft.
  const isDrafting = draft?.params === params && draft.filters.type === type
  const filters = isDrafting ? draft.filters : written
  const rested = useDebouncedValue(filters, RESULTS_DELAY_MS)

  const stopDraft = useCallback(() => {
    if (pending.current) clearTimeout(pending.current.timer)
    pending.current = null
    setDraft(null)
  }, [])

  useEffect(() => stopDraft, [params, stopDraft])

  const change = useCallback(
    (next: ReportFilters, write?: (params: URLSearchParams) => void) => {
      stopDraft()
      changeAddress((nextParams) => {
        writeFilters(nextParams, next)
        nextParams.delete('page')
        write?.(nextParams)
      })
    },
    [changeAddress, stopDraft],
  )

  const changeGradually = useCallback(
    (next: ReportFilters) => {
      if (pending.current) clearTimeout(pending.current.timer)
      setDraft({ params, filters: next })
      pending.current = {
        filters: next,
        timer: setTimeout(() => change(next), ADDRESS_DELAY_MS),
      }
    },
    [change, params],
  )

  const finishChange = useCallback(() => {
    if (pending.current) change(pending.current.filters)
  }, [change])

  return {
    filters,
    /** The filters in the address, without typing or a slider move that has not ended. */
    written,
    applied: isDrafting && rested.type === type ? rested : written,
    change,
    changeGradually,
    finishChange,
  }
}
