import * as z from 'zod'

export const MonthlyBonusResultSchema = z.object({
  processedUsers: z.number().int().nonnegative(),
  errors: z.array(z.string()),
})

export type MonthlyBonusResult = z.output<typeof MonthlyBonusResultSchema>
