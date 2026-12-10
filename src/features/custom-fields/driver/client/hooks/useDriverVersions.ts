import { CACHE_DURATIONS } from '@/data/constants'
import { api } from '@/lib/api'

export function useDriverVersions() {
  const query = api.listings.driverVersions.useQuery(undefined, {
    staleTime: CACHE_DURATIONS.EXTRA_LONG,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  return {
    data: query.data?.releases ?? null,
    rateLimited: query.data?.rateLimited ?? false,
    errorMessage: query.data?.errorMessage ?? null,
    loading: query.isLoading,
    reload: () => {
      void query.refetch()
    },
  }
}
