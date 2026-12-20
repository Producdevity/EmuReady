import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'

export class AccountIdentityRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  findClerkId(userId: string) {
    return this.prisma.user.findUnique({ where: { id: userId }, select: { clerkId: true } })
  }
}
