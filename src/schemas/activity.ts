import * as z from 'zod'

const TimeRangeSchema = z.enum(['24h', '48h', '7d'])
export type TimeRange = z.infer<typeof TimeRangeSchema>

export const DashboardQuerySchema = z.object({
  usersTimeRange: TimeRangeSchema.optional().default('24h').describe('Time range for recent users'),
  listingsTimeRange: TimeRangeSchema.optional()
    .default('24h')
    .describe('Time range for recent handheld reports'),
  commentsTimeRange: TimeRangeSchema.optional()
    .default('24h')
    .describe('Time range for recent comments'),
  reportsTimeRange: TimeRangeSchema.optional()
    .default('24h')
    .describe('Time range for recent reports'),
  bansTimeRange: TimeRangeSchema.optional().default('24h').describe('Time range for recent bans'),
  statsTimeRange: TimeRangeSchema.optional()
    .default('24h')
    .describe('Time range for platform stats'),
})
