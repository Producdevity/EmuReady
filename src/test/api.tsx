import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TRPCClientError, type TRPCLink } from '@trpc/client'
import { observable } from '@trpc/server/observable'
import { type PropsWithChildren } from 'react'
import { api } from '@/lib/api'
import { type AppRouter } from '@/types/trpc'

/** Answers for API calls by path, such as `cpus.options`. A thrown error fails the call. */
export type ApiAnswers = Record<string, (input: unknown) => unknown>

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
}

/** Runs the real API client against fixed answers. */
export function createApiWrapper(answers: ApiAnswers, queryClient = createTestQueryClient()) {
  const link: TRPCLink<AppRouter> =
    () =>
    ({ op }) =>
      observable((observer) => {
        let isActive = true
        async function answer() {
          const respond = answers[op.path]
          if (!respond) throw new Error(`No test answer for ${op.path}`)
          return respond(op.input)
        }
        answer().then(
          (data) => {
            if (!isActive) return
            observer.next({ result: { data } })
            observer.complete()
          },
          (cause: unknown) => {
            if (!isActive) return
            const error = cause instanceof Error ? cause : new Error(String(cause))
            observer.error(TRPCClientError.from<AppRouter>(error))
          },
        )
        return () => {
          isActive = false
        }
      })
  const client = api.createClient({ links: [link] })

  return function ApiWrapper(props: PropsWithChildren) {
    return (
      <api.Provider client={client} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>{props.children}</QueryClientProvider>
      </api.Provider>
    )
  }
}
