import {
  type CreateUserFlag,
  CreateUserFlagSchema,
  type UpdateUserFlag,
  type UserFlagQuery,
} from '@/features/users/flag/shared/user-flag.schemas'
import { checkProfileAccess } from '@/features/users/server/profile-access.service'
import { AppError, ResourceError } from '@/lib/errors'
import { type RoleHolder } from '@/server/auth/actor'
import { recordUserFlagCreated } from '@/server/notifications/events/user-events'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { paginate } from '@/server/utils/pagination'
import { ReportStatus } from '@orm'
import { duplicateUserFlag } from './persistence/user-flag.errors'
import { UserFlagRepository } from './user-flag.repository'

class UserFlagService {
  constructor(private readonly flags: UserFlagRepository) {}

  async create(request: CreateUserFlag, reporter: RoleHolder) {
    const result = CreateUserFlagSchema.safeParse(request)
    if (!result.success) return AppError.badRequest(result.error.issues[0].message)
    const input = result.data
    if (input.userId === reporter.id) return AppError.badRequest('You cannot flag yourself.')
    return this.flags.transaction(async (flags, tx) => {
      const access = await checkProfileAccess(tx, input.userId, {
        currentUserId: reporter.id,
        currentUserRole: reporter.role,
      })
      if (!access.accessible) return ResourceError.user.notFound()
      if (await flags.findOpen(input.userId, reporter.id)) return duplicateUserFlag()

      const flag = await flags.create(input, reporter.id)
      await recordUserFlagCreated(tx, {
        userId: input.userId,
        reporterId: reporter.id,
        flagId: flag.id,
      })
      return flag
    })
  }

  async changeStatus(input: UpdateUserFlag, reviewerId: string) {
    const flag = await this.flags.findStatus(input.id)
    if (!flag) return AppError.notFound('User flag')
    if (flag.status === ReportStatus.RESOLVED || flag.status === ReportStatus.DISMISSED) {
      return AppError.conflict('This flag is closed.')
    }
    return this.flags.review(input, reviewerId)
  }

  async page(query: UserFlagQuery) {
    const { flags, total } = await this.flags.page(query)
    return { flags, pagination: paginate({ total, page: query.page, limit: query.limit }) }
  }
}

export function createUserFlagService(prisma: PrismaRepositoryClient) {
  return new UserFlagService(new UserFlagRepository(prisma))
}
