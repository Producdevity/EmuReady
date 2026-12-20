import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  ACCOUNT_SESSION_DETAILS_SELECT,
  ACCOUNT_SUMMARY_SELECT,
} from './persistence/account-profile.prisma'

export class AccountProfileRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  sessionDetails(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: ACCOUNT_SESSION_DETAILS_SELECT,
    })
  }

  summary(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: ACCOUNT_SUMMARY_SELECT,
    })
  }
}
