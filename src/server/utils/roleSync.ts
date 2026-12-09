import { clerkClient } from '@clerk/nextjs/server'
import { logger } from '@/lib/logger'
import { prisma } from '@/server/db'
import type { Role } from '@orm/client'

/**
 * Copies a stored role to Clerk publicMetadata. The database is the source of truth for roles.
 * Takes the Clerk ID instead of reading it, so callers holding the user's row lock need no
 * second connection.
 */
export async function publishRoleToClerk(clerkId: string, role: Role): Promise<void> {
  try {
    const clerk = await clerkClient()
    await clerk.users.updateUserMetadata(clerkId, { publicMetadata: { role } })
    logger.log(`Synced role ${role} to Clerk for user ${clerkId}`)
  } catch (error) {
    logger.error('Failed to sync role to Clerk:', error)
    throw error
  }
}

/**
 * Syncs all user roles from database to Clerk
 * Useful for initial setup or bulk operations
 */
export async function syncAllRolesToClerk(): Promise<void> {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, clerkId: true, role: true },
    })

    logger.log(`Syncing ${users.length} user roles to Clerk...`)

    const clerk = await clerkClient()

    for (const user of users) {
      try {
        await clerk.users.updateUserMetadata(user.clerkId, { publicMetadata: { role: user.role } })
        logger.log(`Synced role ${user.role} for user ${user.clerkId}`)
      } catch (error) {
        logger.error(`Failed to sync role for user ${user.clerkId}:`, error)
      }
    }

    logger.log('Finished syncing all roles to Clerk')
  } catch (error) {
    logger.error('Failed to sync all roles to Clerk:', error)
    throw error
  }
}
