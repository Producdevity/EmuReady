import { z } from 'zod'

export const GetReportRatingsSchema = z
  .object({ deviceId: z.uuid().optional(), emulatorId: z.uuid().optional() })
  .prefault({})

export const ReportRatingsSchema = z.array(
  z.object({ rank: z.number().int(), label: z.string(), count: z.number().int() }),
)

export type ReportRatingFilters = z.output<typeof GetReportRatingsSchema>
export type ReportRatings = z.output<typeof ReportRatingsSchema>
