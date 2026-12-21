import { type z } from 'zod'
import { type GetSoCsSchema } from '@/schemas/soc'
import { Prisma } from '@orm/client'

const MIN_CONTAINS_LENGTH = 3

export function socSearchWhere(search: string | undefined): Prisma.SoCWhereInput {
  if (!search) return {}

  const contains: Prisma.SoCWhereInput[] =
    search.length >= MIN_CONTAINS_LENGTH
      ? [
          { name: { contains: search, mode: Prisma.QueryMode.insensitive } },
          { manufacturer: { contains: search, mode: Prisma.QueryMode.insensitive } },
        ]
      : []

  return {
    OR: [
      { name: { equals: search, mode: Prisma.QueryMode.insensitive } },
      { manufacturer: { equals: search, mode: Prisma.QueryMode.insensitive } },
      { name: { startsWith: search, mode: Prisma.QueryMode.insensitive } },
      { manufacturer: { startsWith: search, mode: Prisma.QueryMode.insensitive } },
      ...contains,
    ],
  }
}

export function socSearchOrderBy(
  sortField: NonNullable<z.output<typeof GetSoCsSchema>>['sortField'],
  sortDirection: Prisma.SortOrder | undefined,
): Prisma.SoCOrderByWithRelationInput[] {
  const orderBy: Prisma.SoCOrderByWithRelationInput[] = []

  if (sortField && sortDirection) {
    switch (sortField) {
      case 'name':
        orderBy.push({ name: sortDirection })
        break
      case 'manufacturer':
        orderBy.push({ manufacturer: sortDirection })
        break
    }
  }

  return orderBy.length
    ? orderBy
    : [{ manufacturer: Prisma.SortOrder.asc }, { name: Prisma.SortOrder.asc }]
}
