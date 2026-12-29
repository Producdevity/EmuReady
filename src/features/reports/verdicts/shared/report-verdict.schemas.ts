import * as z from 'zod'
import { ListingType } from '@/schemas/common'

export const MAX_VERDICT_GAMES = 50

export const VerdictScope = z
  .enum(['device', 'soc', 'cpu', 'all'])
  .describe('Which reports the verdict is based on')
export type VerdictScope = z.output<typeof VerdictScope>

export const GetReportVerdictsSchema = z
  .object({
    gameIds: z
      .array(z.uuid())
      .min(1)
      .max(MAX_VERDICT_GAMES)
      .describe(`Up to ${MAX_VERDICT_GAMES} game IDs; duplicates are answered once`),
    kind: ListingType.default('handheld').describe('Handheld or PC Reports'),
    deviceId: z
      .uuid()
      .optional()
      .describe('Handheld only: reports on this device, else on devices with its SoC'),
    socId: z
      .uuid()
      .optional()
      .describe("Handheld only: the SoC to fall back to; defaults to the device's SoC"),
    cpuId: z.uuid().optional().describe('PC only: reports on this CPU'),
  })
  .refine((input) => input.kind === 'handheld' || (!input.deviceId && !input.socId), {
    error: 'deviceId and socId apply to Handheld Reports only',
    path: ['kind'],
  })
  .refine((input) => input.kind === 'pc' || !input.cpuId, {
    error: 'cpuId applies to PC Reports only',
    path: ['kind'],
  })

const BestEmulatorSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  rank: z.number().int().describe('Performance rank most of its reports give (1 is best)'),
  reportCount: z.number().int().positive(),
})
export type BestEmulator = z.output<typeof BestEmulatorSchema>

const ReportVerdictSchema = z.object({
  gameId: z.uuid(),
  scope: VerdictScope.nullable().describe('null when no approved report matches'),
  rank: z
    .number()
    .int()
    .nullable()
    .describe(
      'Performance rank most reports in the scope give (1 is best); a tie goes to the worse rank',
    ),
  reportCount: z.number().int().nonnegative(),
  latestReportAt: z.date().nullable(),
  bestEmulator: BestEmulatorSchema.nullable().describe(
    'The emulator with the best rank in the scope; between equal ranks, the one with more reports',
  ),
})
export type ReportVerdict = z.output<typeof ReportVerdictSchema>

export const ReportVerdictsSchema = z.object({
  verdicts: z.array(ReportVerdictSchema).describe('One per requested game, in request order'),
})

export const GetDriverResultsSchema = z.object({
  socId: z.uuid(),
  emulatorId: z.uuid(),
})

const Count = z.int().nonnegative()

export const DriverResultsSchema = z.array(
  z.object({
    fileId: z
      .string()
      .describe('system or the exact report source name and filename joined by |||'),
    people: z.int().positive(),
    counts: z
      .object({
        1: Count,
        2: Count,
        3: Count,
        4: Count,
        5: Count,
        6: Count,
        7: Count,
        8: Count,
      })
      .describe('People per performance rank, 1 best'),
  }),
)

export type DriverResultsInput = z.output<typeof GetDriverResultsSchema>
export type DriverResults = z.output<typeof DriverResultsSchema>
