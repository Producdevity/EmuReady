import * as z from 'zod'

const LookupResultSchema = z.object({
  name: z.string(),
  normalizedTitle: z.string(),
  score: z.number(),
})

const SwitchTitleIdResultSchema = LookupResultSchema.extend({ titleId: z.string() })

const ThreeDsTitleIdResultSchema = LookupResultSchema.extend({
  titleId: z.string(),
  region: z.string(),
  productCode: z.string().nullable(),
})

const SteamAppIdResultSchema = LookupResultSchema.extend({ appId: z.string() })

function lookupSearchOutput<T extends z.ZodType>(result: T) {
  return z.object({
    success: z.literal(true),
    results: z.array(result),
    query: z.string(),
    totalResults: z.number().int().nonnegative(),
  })
}

export const FindSwitchTitleIdOutputSchema = lookupSearchOutput(SwitchTitleIdResultSchema)
export const FindThreeDsTitleIdOutputSchema = lookupSearchOutput(ThreeDsTitleIdResultSchema)
export const FindSteamAppIdOutputSchema = lookupSearchOutput(SteamAppIdResultSchema)

export const BestTitleIdOutputSchema = z.object({
  success: z.literal(true),
  titleId: z.string().nullable(),
  query: z.string(),
  found: z.boolean(),
})

export const BestSteamAppIdOutputSchema = z.object({
  success: z.literal(true),
  appId: z.string().nullable(),
  query: z.string(),
  found: z.boolean(),
})

export const GamesCacheStatsOutputSchema = z.object({
  success: z.literal(true),
  totalGames: z.number().int().nonnegative(),
  cacheStatus: z.enum(['hit', 'miss', 'empty']),
  lastUpdated: z.date().optional(),
})
