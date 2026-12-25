import * as z from 'zod'

export const DAILY_COUNT_DAYS = 14

export const ReportDailyCountsSchema = z.array(
  z.object({
    /** A day in UTC, like 2026-12-22. */
    date: z.iso.date(),
    count: z.number().int().min(0),
  }),
)

export type ReportDailyCounts = z.output<typeof ReportDailyCountsSchema>
