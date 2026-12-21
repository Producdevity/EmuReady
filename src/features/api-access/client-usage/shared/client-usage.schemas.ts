import { z } from 'zod'
import { MAX_CLIENT_NAME_LENGTH } from './client-usage.constants'

export const GetClientEndpointsSchema = z.object({
  client: z.string().min(1).max(MAX_CLIENT_NAME_LENGTH),
})

export const GetClientVersionsSchema = GetClientEndpointsSchema.extend({
  endpoint: z.string().min(1),
})

const UsageSchema = z.object({
  calls: z.number().int(),
  lastCalledOn: z.iso.date().nullable(),
})

export const ClientUsageOutputSchema = z.array(UsageSchema.extend({ client: z.string() }))

export const ClientEndpointsOutputSchema = z.array(UsageSchema.extend({ endpoint: z.string() }))

export const ClientVersionsOutputSchema = z.array(UsageSchema.extend({ version: z.string() }))
