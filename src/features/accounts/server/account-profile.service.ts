import { createClerkClient } from '@clerk/backend'
import { type z } from 'zod'
import { ResourceError } from '@/lib/errors'
import { type UpdateMobileProfileSchema } from '@/schemas/mobileAuth'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { AccountIdentityRepository } from './account-identity.repository'
import { AccountProfileRepository } from './account-profile.repository'

type ClerkUsers = Pick<ReturnType<typeof createClerkClient>['users'], 'updateUser'>

export class AccountProfileService {
  constructor(
    private readonly profiles: AccountProfileRepository,
    private readonly identities: AccountIdentityRepository,
    private readonly clerkUsers: ClerkUsers,
  ) {}

  async sessionDetails(userId: string) {
    const details = await this.profiles.sessionDetails(userId)
    return { trustScore: details?.trustScore ?? 0, profileImage: details?.profileImage ?? null }
  }

  async updateProfile(userId: string, input: z.output<typeof UpdateMobileProfileSchema>) {
    const identity = await this.identities.findClerkId(userId)
    if (!identity?.clerkId) return ResourceError.user.notFound()

    const updateData: Record<string, string> = {}
    if (input.firstName) updateData.firstName = input.firstName
    if (input.lastName) updateData.lastName = input.lastName
    if (input.profileImageUrl) updateData.profileImageUrl = input.profileImageUrl

    if (Object.keys(updateData).length > 0) {
      await this.clerkUsers.updateUser(identity.clerkId, updateData)
    }

    return this.profiles.summary(userId)
  }
}

const clerkClient = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY })

export function createAccountProfileService(prisma: PrismaRepositoryClient): AccountProfileService {
  return new AccountProfileService(
    new AccountProfileRepository(prisma),
    new AccountIdentityRepository(prisma),
    clerkClient.users,
  )
}
