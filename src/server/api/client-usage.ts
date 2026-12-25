import { type AnyTRPCRouter } from '@trpc/server'
import { type FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch'
import { ClientUsageRecorder } from '@/features/api-access/client-usage/server/client-usage.recorder'
import { ClientUsageRepository } from '@/features/api-access/client-usage/server/client-usage.repository'
import { prisma } from '@/server/db'
import { ApiKeyUsageRepository } from '@/server/repositories/api-keys.repository'

const recorder = new ClientUsageRecorder(
  new ClientUsageRepository(prisma),
  new ApiKeyUsageRepository(prisma),
)

export function recordApiCall(headers: Headers, endpoint: string): void {
  recorder.record(headers, [endpoint])
}

export function recordTRPCCalls(
  api: { endpoint: string; router: AnyTRPCRouter },
  request: FetchCreateContextFnOptions,
): void {
  const endpoints = request.info.calls
    .filter((call) => Object.hasOwn(api.router._def.procedures, call.path))
    .map((call) => `${api.endpoint}/${call.path}`)
  recorder.record(request.req.headers, endpoints)
}
