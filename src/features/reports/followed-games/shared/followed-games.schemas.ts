import * as z from 'zod'
import { RatingSchema, ReportCountSchema } from '@/features/reports/shared/rated-hardware.schemas'

export const GetFollowedGamesNewsSchema = z
  .object({ limit: z.number().int().min(1).max(20).default(5) })
  .prefault({})

export const FollowedGamesNewsSchema = z.object({
  followedCount: ReportCountSchema,
  games: z.array(
    z.object({
      game: z.object({
        id: z.uuid(),
        title: z.string(),
        imageUrl: z.string().nullable(),
        boxartUrl: z.string().nullable(),
        bannerUrl: z.string().nullable(),
        system: z.object({ id: z.uuid(), name: z.string(), key: z.string().nullable() }),
      }),
      newReportCount: ReportCountSchema.describe('Approved reports of the last 7 days'),
      rating: RatingSchema.nullable().describe('The rating most Handheld Reports give'),
    }),
  ),
})

export type FollowedGamesNews = z.output<typeof FollowedGamesNewsSchema>
