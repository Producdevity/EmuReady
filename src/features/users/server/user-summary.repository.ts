import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  USER_BASIC_PROFILE_SELECT,
  USER_PROFILE_WITH_COUNTS_SELECT,
  USER_TRUST_SELECT,
  USER_TRUST_WITH_NAME_SELECT,
} from './persistence/user-summary.prisma'

export class UserSummaryRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  trust(userId: string) {
    return this.prisma.user.findUnique({ where: { id: userId }, select: USER_TRUST_SELECT })
  }

  trustWithName(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_TRUST_WITH_NAME_SELECT,
    })
  }

  basicProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_BASIC_PROFILE_SELECT,
    })
  }

  profileWithCounts(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_PROFILE_WITH_COUNTS_SELECT,
    })
  }
}
