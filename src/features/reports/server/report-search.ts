import { escapeLikePattern } from '@/server/utils/query-builders'
import { Prisma } from '@orm/client'

interface TextFilter {
  contains: string
  mode: Prisma.QueryMode
}

function publicSearchFields(filter: TextFilter) {
  return [{ game: { title: filter } }, { emulator: { name: filter } }, { notes: filter }]
}

export function handheldHardwareFields(filter: TextFilter) {
  return [{ device: { modelName: filter } }, { device: { brand: { name: filter } } }]
}

export function pcHardwareFields(filter: TextFilter) {
  return [
    { cpu: { modelName: filter } },
    { cpu: { brand: { name: filter } } },
    { gpu: { modelName: filter } },
    { gpu: { brand: { name: filter } } },
  ]
}

export function everyWordMatches<Where>(
  search: string | null | undefined,
  fields: (filter: TextFilter) => Where[],
): { AND: { OR: Where[] }[] } | undefined {
  const words = search?.trim().split(/\s+/).filter(Boolean) ?? []
  if (words.length === 0) return undefined
  return {
    AND: words.map((word) => ({
      OR: fields({ contains: escapeLikePattern(word), mode: Prisma.QueryMode.insensitive }),
    })),
  }
}

export function handheldReportSearchWhere(
  search: string | null | undefined,
): Prisma.ListingWhereInput | undefined {
  return everyWordMatches<Prisma.ListingWhereInput>(search, (filter) => [
    ...publicSearchFields(filter),
    ...handheldHardwareFields(filter),
  ])
}

export function pcReportSearchWhere(
  search: string | null | undefined,
): Prisma.PcListingWhereInput | undefined {
  return everyWordMatches<Prisma.PcListingWhereInput>(search, (filter) => [
    ...publicSearchFields(filter),
    ...pcHardwareFields(filter),
  ])
}
