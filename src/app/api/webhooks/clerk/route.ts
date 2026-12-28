import { isClerkAPIResponseError } from '@clerk/nextjs/errors'
import { clerkClient, type User } from '@clerk/nextjs/server'
import { verifyWebhook, type WebhookEvent } from '@clerk/nextjs/webhooks'
import { NextResponse } from 'next/server'
import { UserRepository } from '@/features/users/server/user.repository'
import { logger } from '@/lib/logger'
import {
  type ClerkUserId,
  ClerkUserIdSchema,
  type ClerkUserUpdated,
  ClerkUserUpdatedSchema,
} from '@/schemas/clerkWebhook'
import { createAccountDeletionService } from '@/server/api/users-composition'
import { prisma } from '@/server/db'
import { SessionUsersRepository } from '@/server/repositories/session-users.repository'
import { publishRoleToClerk } from '@/server/utils/roleSync'
import { Role } from '@orm'
import type { NextRequest } from 'next/server'

async function handleUserCreated(data: ClerkUserId) {
  const existingUser = await prisma.user.findUnique({
    where: { clerkId: data.id },
    select: { id: true },
  })
  if (existingUser) return

  const clerk = await clerkClient()
  let clerkUser: User
  try {
    // Webhook delivery order is not guaranteed; a late creation must not restore deleted data.
    clerkUser = await clerk.users.getUser(data.id)
  } catch (error) {
    if (isClerkAPIResponseError(error) && error.status === 404) return
    throw error
  }

  const primaryEmail = clerkUser.primaryEmailAddressId
    ? clerkUser.emailAddresses.find((email) => email.id === clerkUser.primaryEmailAddressId)
    : clerkUser.emailAddresses[0]

  if (!primaryEmail) {
    logger.error('Clerk user has no primary email', undefined, { clerkId: data.id })
    return
  }

  await new SessionUsersRepository(prisma).createForClerkUser({
    clerkId: data.id,
    email: primaryEmail.emailAddress,
    username: clerkUser.username,
    profileImage: clerkUser.imageUrl ?? null,
    role: Object.values(Role).find((role) => role === clerkUser.publicMetadata.role),
  })
}

async function handleUserUpdated(data: ClerkUserUpdated) {
  const primaryEmail = data.primary_email_address_id
    ? data.email_addresses.find((email) => email.id === data.primary_email_address_id)
    : data.email_addresses[0]

  if (!primaryEmail) {
    logger.error('Clerk user has no primary email', undefined, { clerkId: data.id })
    return
  }

  const user = await prisma.user.update({
    where: { clerkId: data.id },
    data: { email: primaryEmail.email_address, profileImage: data.image_url ?? null },
    select: { id: true, role: true },
  })

  // The database owns roles. A Clerk role that differs, such as a late write from an older role
  // change, is overwritten with the stored role instead of being copied into the database.
  const clerkRole = data.public_metadata?.role
  if (clerkRole === user.role) return
  await new UserRepository(prisma).publishStoredRole(user.id, async (stored) => {
    if (stored.role !== clerkRole) await publishRoleToClerk(stored.clerkId, stored.role)
  })
}

async function handleUserDeleted(data: ClerkUserId) {
  await createAccountDeletionService(prisma).deleteAccountData({ clerkId: data.id })
}

export async function POST(request: NextRequest) {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET

  if (!WEBHOOK_SECRET) {
    logger.error('CLERK_WEBHOOK_SECRET is missing')
    return NextResponse.json({ error: 'Missing webhook secret' }, { status: 500 })
  }

  let evt: WebhookEvent
  try {
    evt = await verifyWebhook(request, { signingSecret: WEBHOOK_SECRET })
  } catch {
    logger.warn('Clerk webhook has an invalid signature')
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  const { data, type } = evt

  try {
    switch (type) {
      case 'user.created':
        await handleUserCreated(ClerkUserIdSchema.parse(data))
        break
      case 'user.updated':
        await handleUserUpdated(ClerkUserUpdatedSchema.parse(data))
        break
      case 'user.deleted':
        await handleUserDeleted(ClerkUserIdSchema.parse(data))
        break
      default:
        logger.warn('Clerk webhook type is not handled', { type })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error('Clerk webhook failed', error, { type })
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
