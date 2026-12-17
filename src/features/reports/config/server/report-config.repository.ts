import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type Prisma } from '@orm/client'
import { HANDHELD_CONFIG_SELECT } from './persistence/report-config.prisma'

export class ReportConfigRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  handheld(where: Prisma.ListingWhereInput) {
    return this.prisma.listing.findFirst({ where, select: HANDHELD_CONFIG_SELECT })
  }

  async isVerifiedDeveloper(userId: string, emulatorId: string): Promise<boolean> {
    const verified = await this.prisma.verifiedDeveloper.findUnique({
      where: { userId_emulatorId: { userId, emulatorId } },
      select: { id: true },
    })
    return verified !== null
  }
}
