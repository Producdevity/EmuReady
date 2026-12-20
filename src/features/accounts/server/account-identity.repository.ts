import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { ACCOUNT_CLERK_IDENTITY_SELECT } from './persistence/account-identity.prisma'

export class AccountIdentityRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  findClerkId(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: ACCOUNT_CLERK_IDENTITY_SELECT,
    })
  }
}
