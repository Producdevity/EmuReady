import { Prisma } from '@orm/client'

export const USAGE_TOTALS = {
  _sum: { calls: true },
  _max: { day: true },
} satisfies Pick<Prisma.ApiClientDailyCountGroupByArgs, '_sum' | '_max'>

export const MOST_CALLS_FIRST = {
  _sum: { calls: Prisma.SortOrder.desc },
} satisfies Prisma.ApiClientDailyCountOrderByWithAggregationInput

export function calledSinceWhere(day: Date) {
  return { day: { gte: day } } satisfies Prisma.ApiClientDailyCountWhereInput
}
