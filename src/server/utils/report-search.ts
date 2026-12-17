import { Prisma } from '@orm/client'

interface TextFilter {
  contains: string
  mode: Prisma.QueryMode
}

function sharedSearchFields(filter: TextFilter) {
  return [{ game: { title: filter } }, { emulator: { name: filter } }, { notes: filter }]
}

function everyWordMatches<Where>(
  search: string | null | undefined,
  mode: Prisma.QueryMode,
  fields: (filter: TextFilter) => Where[],
): { AND: { OR: Where[] }[] } | undefined {
  const words = search?.trim().split(/\s+/).filter(Boolean) ?? []
  if (words.length === 0) return undefined
  return { AND: words.map((word) => ({ OR: fields({ contains: word, mode }) })) }
}

export function handheldReportSearchWhere(
  search: string | null | undefined,
  mode: Prisma.QueryMode = Prisma.QueryMode.insensitive,
): Prisma.ListingWhereInput | undefined {
  return everyWordMatches<Prisma.ListingWhereInput>(search, mode, (filter) => [
    ...sharedSearchFields(filter),
    { device: { modelName: filter } },
    { device: { brand: { name: filter } } },
  ])
}

export function pcReportSearchWhere(
  search: string | null | undefined,
  mode: Prisma.QueryMode = Prisma.QueryMode.insensitive,
): Prisma.PcListingWhereInput | undefined {
  return everyWordMatches<Prisma.PcListingWhereInput>(search, mode, (filter) => [
    ...sharedSearchFields(filter),
    { cpu: { modelName: filter } },
    { gpu: { modelName: filter } },
  ])
}
