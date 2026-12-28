import { useCallback, useMemo } from 'react'
import { type z } from 'zod'

interface AdminTableFiltersApi {
  additionalParams: Record<string, string>
  setAdditionalParam: (key: string, value: string) => void
}

type WithFallbacks<TFilters> = z.ZodObject<{
  [K in keyof TFilters]: z.ZodCatch<z.ZodType<TFilters[K]>>
}>

export function useAdminFilters<TFilters extends Record<string, string | null>>(
  table: AdminTableFiltersApi,
  schema: WithFallbacks<TFilters>,
) {
  const { additionalParams, setAdditionalParam } = table
  const filters = useMemo(() => schema.parse(additionalParams), [additionalParams, schema])

  const setFilter = useCallback(
    <K extends keyof TFilters & string>(key: K, value: TFilters[K]) => {
      setAdditionalParam(key, value ?? '')
    },
    [setAdditionalParam],
  )

  const clearAll = useCallback(() => {
    for (const key of Object.keys(schema.shape)) setAdditionalParam(key, '')
  }, [setAdditionalParam, schema])

  return { filters, setFilter, clearAll }
}
