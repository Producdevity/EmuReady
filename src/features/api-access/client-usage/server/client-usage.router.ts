import {
  ClientEndpointsOutputSchema,
  ClientUsageOutputSchema,
  ClientVersionsOutputSchema,
  GetClientEndpointsSchema,
  GetClientVersionsSchema,
} from '@/features/api-access/client-usage/shared/client-usage.schemas'
import { adminProcedure, createTRPCRouter } from '@/server/api/trpc'
import { createClientUsageService } from './client-usage.service'

export const clientUsageRouter = createTRPCRouter({
  clients: adminProcedure
    .output(ClientUsageOutputSchema)
    .query(({ ctx }) => createClientUsageService(ctx.prisma).clients()),

  endpoints: adminProcedure
    .input(GetClientEndpointsSchema)
    .output(ClientEndpointsOutputSchema)
    .query(({ ctx, input }) => createClientUsageService(ctx.prisma).endpoints(input.client)),

  versions: adminProcedure
    .input(GetClientVersionsSchema)
    .output(ClientVersionsOutputSchema)
    .query(({ ctx, input }) =>
      createClientUsageService(ctx.prisma).versions(input.client, input.endpoint),
    ),
})
