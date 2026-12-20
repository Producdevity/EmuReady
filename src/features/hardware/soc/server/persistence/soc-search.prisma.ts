import { type Prisma } from '@orm/client'

const MIN_CONTAINS_LENGTH = 3

export function socSearchWhere(search: string | undefined): Prisma.SoCWhereInput {
  if (!search) return {}

  const contains: Prisma.SoCWhereInput[] =
    search.length >= MIN_CONTAINS_LENGTH
      ? [
          { name: { contains: search, mode: 'insensitive' } },
          { manufacturer: { contains: search, mode: 'insensitive' } },
        ]
      : []

  return {
    OR: [
      { name: { equals: search, mode: 'insensitive' } },
      { manufacturer: { equals: search, mode: 'insensitive' } },
      { name: { startsWith: search, mode: 'insensitive' } },
      { manufacturer: { startsWith: search, mode: 'insensitive' } },
      ...contains,
    ],
  }
}

export function socSearchOrderBy(
  sortField: 'name' | 'manufacturer' | 'devicesCount' | undefined,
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

  return orderBy.length ? orderBy : [{ manufacturer: 'asc' }, { name: 'asc' }]
}
