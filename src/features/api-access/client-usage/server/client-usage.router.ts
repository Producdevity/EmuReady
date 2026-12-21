import { adminProcedure, createTRPCRouter } from '@/server/api/trpc'
import { createClientUsageService } from './client-usage.service'
import {
  ClientEndpointsOutputSchema,
  ClientUsageOutputSchema,
  GetClientEndpointsSchema,
} from '../shared/client-usage.schemas'

export const clientUsageRouter = createTRPCRouter({
  clients: adminProcedure
    .output(ClientUsageOutputSchema)
    .query(({ ctx }) => createClientUsageService(ctx.prisma).clients()),

  endpoints: adminProcedure
    .input(GetClientEndpointsSchema)
    .output(ClientEndpointsOutputSchema)
    .query(({ ctx, input }) => createClientUsageService(ctx.prisma).endpoints(input.client)),
})
