import { isClerkAPIResponseError } from '@clerk/nextjs/errors'
import { clerkClient } from '@clerk/nextjs/server'
import { logger } from '@/lib/logger'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { SessionUsersRepository } from '@/server/repositories/session-users.repository'
import { Role } from '@orm'

async function currentClerkUser(clerkId: string) {
  const clerk = await clerkClient()
  try {
    return await clerk.users.getUser(clerkId)
  } catch (error) {
    if (isClerkAPIResponseError(error) && error.status === 404) return null
    throw error
  }
}

/** Creates the account from what Clerk knows now, or returns null for a person Clerk deleted. */
export async function createAccountFromClerk(prisma: PrismaRepositoryClient, clerkId: string) {
  const person = await currentClerkUser(clerkId)
  if (!person) return null

  const email =
    person.emailAddresses.find(({ id }) => id === person.primaryEmailAddressId) ??
    person.emailAddresses[0]
  if (!email) {
    logger.error('Clerk user has no primary email')
    return null
  }

  return new SessionUsersRepository(prisma).createForClerkUser({
    clerkId,
    email: email.emailAddress,
    username: person.username,
    profileImage: ownPicture(person.hasImage, person.imageUrl),
    role: Object.values(Role).find((role) => role === person.publicMetadata.role),
  })
}

// Clerk also has an address for people without a picture. It shows a generated one.
export function ownPicture(hasImage: boolean, url: string | null | undefined) {
  return hasImage && url ? url : null
}
