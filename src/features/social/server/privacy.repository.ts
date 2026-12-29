import { type z } from 'zod'
import { PRIVACY_FIELDS, type UpdatePrivacySchema } from '@/features/social/shared/privacy.schemas'
import { AppError, ResourceError } from '@/lib/errors'
import { PrismaWriteRepository } from '@/server/persistence/prisma.repository'
import { UserPreferencesRepository } from '@/server/repositories/user-preferences.repository'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import type { PrismaClient } from '@orm/client'

export class PrivacyRepository extends PrismaWriteRepository<void> {
  private readonly preferences: UserPreferencesRepository

  constructor(prisma: PrismaClient) {
    super(prisma)
    this.preferences = new UserPreferencesRepository(prisma)
  }

  protected translateWriteError(error: unknown): never {
    if (isPrismaError(error, PRISMA_ERROR_CODES.FOREIGN_KEY_CONSTRAINT_VIOLATION))
      return ResourceError.user.notFound()
    return AppError.databaseError('privacy update', error instanceof Error ? error : undefined)
  }

  async privacy(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { settings: { select: PRIVACY_FIELDS } },
    })
    if (!user) return ResourceError.user.notFound()
    return user.settings ?? this.preferences.defaultSettings()
  }

  updatePrivacy(userId: string, patch: z.output<typeof UpdatePrivacySchema>) {
    if (!Object.keys(patch).length) return this.privacy(userId)
    return this.executeWrite(
      () =>
        this.prisma.userSettings.upsert({
          where: { userId },
          create: { userId, ...patch },
          update: patch,
          select: PRIVACY_FIELDS,
        }),
      undefined,
    )
  }
}
