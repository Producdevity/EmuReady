import {
  ClientEndpointsOutputSchema,
  ClientUsageOutputSchema,
  ClientVersionsOutputSchema,
  EndpointClientsOutputSchema,
  EndpointUsageOutputSchema,
  GetClientEndpointsSchema,
  GetClientUsageSchema,
  GetClientVersionsSchema,
  GetEndpointClientsSchema,
  GetEndpointUsageSchema,
} from '@/features/api-access/client-usage/shared/client-usage.schemas'
import { adminProcedure, createTRPCRouter } from '@/server/api/trpc'
import { createClientUsageService } from './client-usage.service'

export const clientUsageRouter = createTRPCRouter({
  clients: adminProcedure
    .input(GetClientUsageSchema)
    .output(ClientUsageOutputSchema)
    .query(({ ctx, input }) =>
      createClientUsageService(ctx.prisma).clients(input.period, input.limit),
    ),

  endpoints: adminProcedure
    .input(GetClientEndpointsSchema)
    .output(ClientEndpointsOutputSchema)
    .query(({ ctx, input }) =>
      createClientUsageService(ctx.prisma).endpoints(input.client, input.period),
    ),

  versions: adminProcedure
    .input(GetClientVersionsSchema)
    .output(ClientVersionsOutputSchema)
    .query(({ ctx, input }) =>
      createClientUsageService(ctx.prisma).versions(input.client, input.endpoint, input.period),
    ),

  usedEndpoints: adminProcedure
    .input(GetEndpointUsageSchema)
    .output(EndpointUsageOutputSchema)
    .query(({ ctx, input }) =>
      createClientUsageService(ctx.prisma).endpointUsage(input.period, input.search, input.limit),
    ),

  endpointClients: adminProcedure
    .input(GetEndpointClientsSchema)
    .output(EndpointClientsOutputSchema)
    .query(({ ctx, input }) =>
      createClientUsageService(ctx.prisma).endpointClients(
        input.endpoint,
        input.period,
        input.limit,
      ),
    ),
})
