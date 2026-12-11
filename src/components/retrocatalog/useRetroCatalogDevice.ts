'use client'

import { useQuery } from '@tanstack/react-query'
import { CACHE_DURATIONS } from '@/data/constants'
import http from '@/rest/http'

const RETROCATALOG_REFERRER = '?referrer=emuready'

interface RetroCatalogDevice {
  modelName: string
  brandName: string
  id: string
  url: string
}

interface UseRetroCatalogDeviceOptions {
  brandName: string
  modelName: string
  enabled?: boolean
}

interface UseRetroCatalogDeviceResult {
  exists: boolean
  url: string | null
  isLoading: boolean
  deviceId: string | null
}

async function fetchRetroCatalogDevice(
  brandName: string,
  modelName: string,
): Promise<RetroCatalogDevice | null> {
  const encodedBrand = encodeURIComponent(brandName)
  const encodedModel = encodeURIComponent(modelName)
  const apiUrl = `/api/retrocatalog/${encodedBrand}/${encodedModel}`

  const response = await http.get<RetroCatalogDevice[] | null>(apiUrl)
  if (!response.data) throw new Error('RetroCatalog did not answer the device lookup')

  return response.data[0] ?? null
}

/**
 * Hook to check if a device exists on RetroCatalog
 * Caches answers for 24 hours since the device catalog rarely changes. Failed lookups are not cached.
 */
export function useRetroCatalogDevice(
  options: UseRetroCatalogDeviceOptions,
): UseRetroCatalogDeviceResult {
  const enabled = options.enabled ?? true

  const query = useQuery({
    queryKey: ['retrocatalog', options.brandName, options.modelName],
    queryFn: () => fetchRetroCatalogDevice(options.brandName, options.modelName),
    enabled: enabled && Boolean(options.brandName) && Boolean(options.modelName),
    staleTime: CACHE_DURATIONS.STATIC,
    gcTime: CACHE_DURATIONS.STATIC_GC,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  const device = query.data

  return {
    exists: Boolean(device),
    url: device ? `${device.url}${RETROCATALOG_REFERRER}` : null,
    isLoading: query.isLoading,
    deviceId: device?.id ?? null,
  }
}
