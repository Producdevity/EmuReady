import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type ResolvedPagination } from '@/server/utils/pagination'
import { type Prisma } from '@orm/client'

interface SocSearchQuery {
  where: Prisma.SoCWhereInput
  orderBy: Prisma.SoCOrderByWithRelationInput[]
  pagination: ResolvedPagination
}

export class SocSearchRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async search({ where, orderBy, pagination }: SocSearchQuery) {
    const [socs, total] = await Promise.all([
      this.prisma.soC.findMany({ where, orderBy, skip: pagination.skip, take: pagination.take }),
      this.prisma.soC.count({ where }),
    ])
    return { socs, total }
  }

  byId(id: string) {
    return this.prisma.soC.findUnique({ where: { id } })
  }
}
