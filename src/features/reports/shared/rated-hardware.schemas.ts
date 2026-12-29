import * as z from 'zod'

export const HardwareScopeSchema = z
  .enum(['device', 'chip', 'all'])
  .describe('Whose reports count: the device, every device with its chip, or all hardware')
export type HardwareScope = z.output<typeof HardwareScopeSchema>

export const ReportCountSchema = z.number().int().nonnegative()

export const RatingShareSchema = z.object({
  good: ReportCountSchema.describe('Reports that say Great or better'),
  total: ReportCountSchema,
})

export const RatedEmulatorSchema = RatingShareSchema.extend({
  id: z.uuid(),
  name: z.string(),
  logo: z.string().nullable(),
})

export const RatingSchema = z.object({ rank: z.number().int(), label: z.string() })
