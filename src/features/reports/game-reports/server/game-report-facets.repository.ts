import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'

export class GameReportFacetsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  devicesByIds(ids: string[]) {
    return this.prisma.device.findMany({
      where: { id: { in: ids } },
      select: { id: true, socId: true },
    })
  }
}
