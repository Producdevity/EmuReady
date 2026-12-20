import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'

export class VerifiedDeveloperRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async isVerified(userId: string, emulatorId: string): Promise<boolean> {
    const developer = await this.prisma.verifiedDeveloper.findUnique({
      where: { userId_emulatorId: { userId, emulatorId } },
      select: { id: true },
    })
    return developer !== null
  }
}
