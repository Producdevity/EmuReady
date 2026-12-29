import * as z from 'zod'
import {
  HardwareScopeSchema,
  RatedEmulatorSchema,
  RatingSchema,
  ReportCountSchema,
} from '@/features/reports/shared/rated-hardware.schemas'
import { RatingCountsSchema } from '@/features/reports/shared/rating-counts.schemas'
import { ListingType } from '@/schemas/common'

export const GetGameAnswerSchema = z
  .object({
    gameId: z.uuid(),
    type: ListingType,
    deviceId: z.uuid().optional().describe('Handheld only: the device to answer for'),
  })
  .refine((input) => input.type === 'handheld' || !input.deviceId, {
    error: 'deviceId applies to Handheld Reports only',
    path: ['deviceId'],
  })

const VerdictSchema = RatingSchema.extend({
  count: ReportCountSchema.describe('Reports that give this rating'),
  total: ReportCountSchema,
  ratings: RatingCountsSchema,
  newestAt: z.date().nullable().describe('When the newest report was added'),
})

export const GameAnswerSchema = z
  .object({
    device: z
      .object({ id: z.uuid(), name: z.string(), chip: z.string().nullable() })
      .nullable()
      .describe('The device that was asked for'),
    scope: HardwareScopeSchema,
    verdict: VerdictSchema.describe('The rating most reports in the scope give'),
    allDevices: VerdictSchema,
    emulator: RatedEmulatorSchema.extend({
      scope: HardwareScopeSchema,
      isBest: z
        .boolean()
        .describe('False when no emulator has enough reports; then it is the most reported one'),
    }),
    report: z
      .object({
        id: z.uuid(),
        authorName: z.string().nullable(),
        hardware: z.string(),
        rating: RatingSchema,
        settings: z.array(z.object({ label: z.string(), value: z.string() })),
      })
      .nullable()
      .describe('The best rated report of the emulator, and between equals the most helpful one'),
  })
  .nullable()
  .describe('Null when the game has no approved report of this type')

export type GameAnswerInput = z.output<typeof GetGameAnswerSchema>
export type GameAnswer = NonNullable<z.output<typeof GameAnswerSchema>>
