import { type z } from 'zod'
import { ResourceError } from '@/lib/errors'
import { type GetSoCsSchema } from '@/schemas/soc'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { socSearchOrderBy, socSearchWhere } from './persistence/soc-search.prisma'
import { SocSearchRepository } from './soc-search.repository'

const DEFAULT_LIMIT = 20

export class SocSearchService {
  constructor(private readonly repository: SocSearchRepository) {}

  async list(input: z.output<typeof GetSoCsSchema>) {
    const pagination = resolvePagination(input, DEFAULT_LIMIT)
    const { socs, total } = await this.repository.search({
      where: socSearchWhere(input?.search),
      orderBy: socSearchOrderBy(input?.sortField, input?.sortDirection),
      pagination,
    })

    return { socs, pagination: paginationResult(total, pagination) }
  }

  async byId(id: string) {
    const soc = await this.repository.byId(id)
    return soc ?? ResourceError.soc.notFound()
  }
}

export function createSocSearchService(prisma: PrismaRepositoryClient): SocSearchService {
  return new SocSearchService(new SocSearchRepository(prisma))
}
