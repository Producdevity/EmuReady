import { type UrlParams } from '@/hooks/useUrlParams'
import { api } from '@/lib/api'
import { setUrlParam } from '@/utils/url-params'

const PARAM = 'compare'

/** The device whose results stand next to those of the page. */
export function useComparison(deviceId: string, { params, changeParams }: UrlParams) {
  const requested = params.get(PARAM)
  const query = api.hardwareResults.device.useQuery(
    { device: requested ?? '' },
    { enabled: requested !== null && requested !== deviceId },
  )
  const other = requested !== null && query.data?.id !== deviceId ? query.data : undefined

  return {
    other,
    isPending: query.isLoading,
    /** `null` stops comparing. */
    compareWith: (id: string | null) =>
      changeParams((next) => setUrlParam(next, PARAM, id), { push: true }),
  }
}

export type Comparison = ReturnType<typeof useComparison>
