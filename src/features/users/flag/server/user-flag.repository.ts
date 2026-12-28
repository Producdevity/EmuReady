import {
  type CreateUserFlag,
  type UpdateUserFlag,
  type UserFlagQuery,
} from '@/features/users/flag/shared/user-flag.schemas'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
  type TransactionOnlyClient,
} from '@/server/persistence/prisma.repository'
import { resolvePagination } from '@/server/utils/pagination'
import { userFlagWriteError } from './persistence/user-flag.errors'
import {
  FLAG_ID_SELECT,
  FLAG_STATUS_SELECT,
  NEWEST_FLAGS,
  OPEN_USER_FLAGS,
  USER_FLAG_SELECT,
  userFlagWhere,
} from './persistence/user-flag.prisma'

export class UserFlagRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  transaction<T>(operation: (flags: UserFlagRepository, tx: TransactionOnlyClient) => Promise<T>) {
    return this.inTransaction((tx) => operation(new UserFlagRepository(tx), tx))
  }

  findOpen(userId: string, reportedById: string) {
    return this.prisma.userFlag.findFirst({
      where: { userId, reportedById, ...OPEN_USER_FLAGS },
      select: FLAG_ID_SELECT,
    })
  }

  create(input: CreateUserFlag, reportedById: string) {
    return this.requireTransaction()
      .userFlag.create({
        data: {
          userId: input.userId,
          reportedById,
          reason: input.reason,
          description: input.description || null,
        },
        select: FLAG_ID_SELECT,
      })
      .catch(userFlagWriteError)
  }

  findStatus(id: string) {
    return this.prisma.userFlag.findUnique({ where: { id }, select: FLAG_STATUS_SELECT })
  }

  review(input: UpdateUserFlag, reviewedById: string) {
    return this.prisma.userFlag
      .update({
        where: { id: input.id, ...OPEN_USER_FLAGS },
        data: {
          status: input.status,
          reviewNotes: input.reviewNotes === '' ? null : input.reviewNotes,
          reviewedById,
          reviewedAt: new Date(),
        },
        select: FLAG_STATUS_SELECT,
      })
      .catch(userFlagWriteError)
  }

  countOpen() {
    return this.prisma.userFlag.count({ where: OPEN_USER_FLAGS })
  }

  async page(query: UserFlagQuery) {
    const where = userFlagWhere(query)
    const { skip, take } = resolvePagination(query)
    const [flags, total] = await Promise.all([
      this.prisma.userFlag.findMany({
        where,
        select: USER_FLAG_SELECT,
        orderBy: NEWEST_FLAGS,
        skip,
        take,
      }),
      this.prisma.userFlag.count({ where }),
    ])
    return { flags, total }
  }
}
