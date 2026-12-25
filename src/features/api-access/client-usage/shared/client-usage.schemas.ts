import * as z from 'zod'
import {
  CLIENT_USAGE_PAGE_SIZE,
  CLIENT_USAGE_PERIODS,
  DEFAULT_CLIENT_USAGE_PERIOD,
  MAX_CLIENT_NAME_LENGTH,
  MAX_CLIENT_USAGE_LIMIT,
  MAX_ENDPOINT_SEARCH_LENGTH,
} from './client-usage.constants'

const PeriodSchema = z.literal(CLIENT_USAGE_PERIODS).default(DEFAULT_CLIENT_USAGE_PERIOD)

const LimitSchema = z
  .number()
  .int()
  .min(1)
  .max(MAX_CLIENT_USAGE_LIMIT)
  .default(CLIENT_USAGE_PAGE_SIZE)

export const GetClientUsageSchema = z.object({ period: PeriodSchema, limit: LimitSchema })

export const GetClientEndpointsSchema = z.object({
  client: z.string().min(1).max(MAX_CLIENT_NAME_LENGTH),
  period: PeriodSchema,
})

export const GetClientVersionsSchema = GetClientEndpointsSchema.extend({
  endpoint: z.string().min(1),
})

export const GetEndpointUsageSchema = z.object({
  period: PeriodSchema,
  limit: LimitSchema,
  search: z.string().trim().max(MAX_ENDPOINT_SEARCH_LENGTH).default(''),
})

export const GetEndpointClientsSchema = z.object({
  endpoint: z.string().min(1),
  period: PeriodSchema,
  limit: LimitSchema,
})

const UsageSchema = z.object({
  calls: z.number().int(),
  lastCalledOn: z.iso.date().nullable(),
})

function listOutput<T extends z.ZodRawShape>(shape: T) {
  return z.object({
    items: z.array(UsageSchema.extend(shape)),
    total: z.number().int(),
  })
}

export const ClientUsageOutputSchema = listOutput({ client: z.string() })

export const EndpointUsageOutputSchema = listOutput({ endpoint: z.string() })

export const EndpointClientsOutputSchema = listOutput({ client: z.string() })

export const ClientEndpointsOutputSchema = z.array(UsageSchema.extend({ endpoint: z.string() }))

export const ClientVersionsOutputSchema = z.array(UsageSchema.extend({ version: z.string() }))

export type ClientUsagePeriod = z.output<typeof PeriodSchema>
