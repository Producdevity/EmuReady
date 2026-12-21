import { clerkClient } from '@clerk/nextjs/server'
import { ResourceError } from '@/lib/errors'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { AccountIdentityRepository } from './account-identity.repository'

export class AccountSessionService {
  constructor(private readonly accounts: AccountIdentityRepository) {}

  async listActive(userId: string, currentSessionId: string | null | undefined) {
    const identity = await this.accounts.findClerkId(userId)
    if (!identity?.clerkId) return ResourceError.user.notFound()

    const clerk = await clerkClient()
    const sessions = await clerk.sessions.getSessionList({
      userId: identity.clerkId,
      status: 'active',
    })

    return {
      currentSessionId,
      sessions: sessions.data.map((session) => ({
        id: session.id,
        status: session.status,
        lastActiveAt: session.lastActiveAt,
        createdAt: session.createdAt,
        expireAt: session.expireAt,
        latestActivity: session.latestActivity,
      })),
    }
  }

  async revoke(userId: string, sessionId: string) {
    const identity = await this.accounts.findClerkId(userId)
    if (!identity?.clerkId) return ResourceError.user.notFound()

    const clerk = await clerkClient()
    const sessions = await clerk.sessions.getSessionList({ userId: identity.clerkId })
    if (!sessions.data.some((session) => session.id === sessionId)) {
      return ResourceError.account.sessionNotFound()
    }

    await clerk.sessions.revokeSession(sessionId)
    return { success: true }
  }
}

export function createAccountSessionService(prisma: PrismaRepositoryClient): AccountSessionService {
  return new AccountSessionService(new AccountIdentityRepository(prisma))
}
