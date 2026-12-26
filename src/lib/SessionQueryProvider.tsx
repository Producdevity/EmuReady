'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { httpBatchLink, httpLink, splitLink } from '@trpc/client'
import { getQueryKey } from '@trpc/react-query'
import { type PropsWithChildren, useState, useLayoutEffect } from 'react'
import superjson from 'superjson'
import { CACHE_DURATIONS } from '@/data/constants'
import { createSessionGate } from '@/lib/session-gate'
import { shouldRetryTRPCQuery } from '@/lib/trpc-client-errors'
import { isSentAlone, isSentWhenPageCloses } from './request-context'
import { api } from './trpc-react'

function configureQueryDefaults(queryClient: QueryClient) {
  const lookupDefaults = {
    staleTime: CACHE_DURATIONS.LOOKUP,
    gcTime: CACHE_DURATIONS.LOOKUP_GC,
  }

  queryClient.setQueryDefaults(getQueryKey(api.cpus.options), lookupDefaults)
  queryClient.setQueryDefaults(getQueryKey(api.cpus.getByIds), lookupDefaults)
  queryClient.setQueryDefaults(getQueryKey(api.gpus.options), lookupDefaults)
  queryClient.setQueryDefaults(getQueryKey(api.gpus.getByIds), lookupDefaults)
  queryClient.setQueryDefaults(getQueryKey(api.devices.options), lookupDefaults)
  queryClient.setQueryDefaults(getQueryKey(api.devices.getByIds), lookupDefaults)
  queryClient.setQueryDefaults(getQueryKey(api.socs.options), lookupDefaults)
  queryClient.setQueryDefaults(getQueryKey(api.socs.getByIds), lookupDefaults)
  queryClient.setQueryDefaults(getQueryKey(api.systems.get), lookupDefaults)
  queryClient.setQueryDefaults(getQueryKey(api.emulators.get), lookupDefaults)
  queryClient.setQueryDefaults(getQueryKey(api.performanceScales.get), lookupDefaults)
  queryClient.setQueryDefaults(getQueryKey(api.listings.performanceScales), lookupDefaults)
}

function createQueryClient() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: CACHE_DURATIONS.SHORT,
        gcTime: CACHE_DURATIONS.MEDIUM,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        retry: shouldRetryTRPCQuery,
        retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      },
      mutations: { retry: false },
    },
  })

  configureQueryDefaults(queryClient)

  return queryClient
}

const API_URL = '/api/trpc'

const MAX_URL_LENGTH = 2000

const MAX_TRPC_BATCH_ITEMS = 20

export function SessionQueryProvider(
  props: PropsWithChildren<{ sessionId: string | null | undefined }>,
) {
  const [queryClient] = useState(createQueryClient)
  const [sessionGate] = useState(() => createSessionGate(props.sessionId))

  useLayoutEffect(() => {
    if (props.sessionId === undefined) return
    const { hasOtherAnswers } = sessionGate.open(props.sessionId)
    if (hasOtherAnswers) void queryClient.resetQueries()
  }, [props.sessionId, queryClient, sessionGate])

  const [trpcClient] = useState(() => {
    async function headers() {
      await sessionGate.pass()
      return {}
    }

    return api.createClient({
      links: [
        splitLink({
          condition: isSentWhenPageCloses,
          // A batch waits for a timer, which a page that closes no longer runs.
          true: httpLink({
            url: API_URL,
            transformer: superjson,
            fetch: (url, options) => fetch(url, { ...options, keepalive: true }),
          }),
          false: splitLink({
            condition: isSentAlone,
            true: httpLink({ url: API_URL, transformer: superjson, headers }),
            false: httpBatchLink({
              url: API_URL,
              transformer: superjson,
              headers,
              maxURLLength: MAX_URL_LENGTH,
              maxItems: MAX_TRPC_BATCH_ITEMS,
            }),
          }),
        }),
      ],
    })
  })

  return (
    <api.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>{props.children}</QueryClientProvider>
    </api.Provider>
  )
}
