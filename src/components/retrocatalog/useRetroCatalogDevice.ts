'use client'

import { useQuery } from '@tanstack/react-query'
import * as z from 'zod'
import { CACHE_DURATIONS } from '@/data/constants'

const RETROCATALOG_REFERRER = '?referrer=emuready'

const DevicesSchema = z.array(z.object({ url: z.string() })).nullable()

interface UseRetroCatalogDeviceOptions {
  brandName: string
  modelName: string
  enabled?: boolean
}

interface UseRetroCatalogDeviceResult {
  exists: boolean
  url: string | null
  isLoading: boolean
}

async function fetchRetroCatalogDevice(brandName: string, modelName: string) {
  const encodedBrand = encodeURIComponent(brandName)
  const encodedModel = encodeURIComponent(modelName)
  const apiUrl = `/api/retrocatalog/${encodedBrand}/${encodedModel}`

  const response = await fetch(apiUrl)
  const devices = response.ok ? DevicesSchema.parse(await response.json()) : null
  if (!devices) throw new Error('RetroCatalog did not answer the device lookup')

  return devices[0] ?? null
}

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
  }
}
