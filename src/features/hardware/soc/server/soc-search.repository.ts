import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type Prisma } from '@orm/client'

interface SocSearchQuery {
  where: Prisma.SoCWhereInput
  orderBy: Prisma.SoCOrderByWithRelationInput[]
  skip: number
  take: number
}

export class SocSearchRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async search({ where, orderBy, skip, take }: SocSearchQuery) {
    const [socs, total] = await Promise.all([
      this.prisma.soC.findMany({ where, orderBy, skip, take }),
      this.prisma.soC.count({ where }),
    ])
    return { socs, total }
  }

  byId(id: string) {
    return this.prisma.soC.findUnique({ where: { id } })
  }
}
