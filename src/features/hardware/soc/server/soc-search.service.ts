import { type z } from 'zod'
import { ResourceError } from '@/lib/errors'
import { type GetSoCsSchema } from '@/schemas/soc'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { calculateOffset, paginate } from '@/server/utils/pagination'
import { socSearchOrderBy, socSearchWhere } from './persistence/soc-search.prisma'
import { SocSearchRepository } from './soc-search.repository'

const DEFAULT_LIMIT = 20

export class SocSearchService {
  constructor(private readonly repository: SocSearchRepository) {}

  async list(input: z.output<typeof GetSoCsSchema>) {
    const {
      search,
      limit = DEFAULT_LIMIT,
      offset = 0,
      page,
      sortField,
      sortDirection,
    } = input ?? {}
    const skip = calculateOffset({ page, offset }, limit)

    const { socs, total } = await this.repository.search({
      where: socSearchWhere(search),
      orderBy: socSearchOrderBy(sortField, sortDirection),
      skip,
      take: limit,
    })

    return {
      socs,
      pagination: paginate({ total, page: page ?? Math.floor(skip / limit) + 1, limit }),
    }
  }

  async byId(id: string) {
    const soc = await this.repository.byId(id)
    return soc ?? ResourceError.soc.notFound()
  }
}

export function createSocSearchService(prisma: PrismaRepositoryClient): SocSearchService {
  return new SocSearchService(new SocSearchRepository(prisma))
}
