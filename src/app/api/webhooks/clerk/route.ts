import { isClerkAPIResponseError } from '@clerk/nextjs/errors'
import { clerkClient, type User } from '@clerk/nextjs/server'
import { verifyWebhook } from '@clerk/nextjs/webhooks'
import { NextResponse } from 'next/server'
import { AccountDeletionRepository } from '@/features/accounts/server/account-deletion.repository'
import { AccountDeletionService } from '@/features/accounts/server/account-deletion.service'
import { UserRepository } from '@/features/users/server/user.repository'
import analytics from '@/lib/analytics'
import { prisma } from '@/server/db'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { publishRoleToClerk } from '@/server/utils/roleSync'
import { Role } from '@orm'
import type { NextRequest } from 'next/server'

interface ClerkWebhookEvent {
  data: {
    id: string
    username?: string
    email_addresses: { id: string; email_address: string }[]
    primary_email_address_id?: string
    public_metadata?: { role?: Role }
    image_url?: string
  }
  type: string
}

async function handleUserCreated(data: ClerkWebhookEvent['data']) {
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
    console.error('❌ No primary email found for user:', data.id)
    return
  }

  const role =
    Object.values(Role).find((role) => role === clerkUser.publicMetadata.role) ?? Role.USER

  // Normalize username to lowercase for consistency
  let displayName: string | null = null
  if (clerkUser.username) {
    const sanitizedUsername = clerkUser.username.trim().toLowerCase()
    // Validate username: lowercase alphanumeric, underscores, hyphens, 3-30 chars
    const isValidUsername = /^[a-z0-9_-]{3,30}$/.test(sanitizedUsername)

    if (isValidUsername) {
      displayName = sanitizedUsername
    } else {
      console.warn(
        `⚠️ Invalid username format during user creation: "${clerkUser.username}" (normalized: "${sanitizedUsername}") for user ${data.id}. Creating user without username.`,
      )
    }
  }

  try {
    const user = await prisma.user.create({
      data: {
        clerkId: data.id,
        email: primaryEmail.emailAddress,
        name: displayName,
        profileImage: clerkUser.imageUrl ?? null,
        role: role,
        settings: { create: {} },
      },
    })

    analytics.user.signedUp({ userId: user.id })

    analytics.userJourney.registrationCompleted({ userId: user.id })

    analytics.userJourney.registrationStarted({ userId: user.id })

    analytics.conversion.funnelStepCompleted({
      userId: user.id,
      funnelName: 'user_registration',
      stepName: 'registration_completed',
      stepIndex: 1,
    })
  } catch (error) {
    if (isPrismaError(error, PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION)) {
      const concurrentlyCreatedUser = await prisma.user.findUnique({
        where: { clerkId: data.id },
        select: { id: true },
      })
      if (concurrentlyCreatedUser) return
    }

    console.error('❌ Failed to create user in database:', error)
    throw error
  }
}

async function handleUserUpdated(data: ClerkWebhookEvent['data']) {
  const primaryEmail = data.primary_email_address_id
    ? data.email_addresses.find((email) => email.id === data.primary_email_address_id)
    : data.email_addresses[0]

  if (!primaryEmail) {
    console.error('❌ No primary email found for user:', data.id)
    return
  }

  // Sanitize and validate display name
  let displayName: string | null = null
  if (data.username) {
    // Normalize to lowercase and trim whitespace
    const sanitizedUsername = data.username.trim().toLowerCase()
    // Validate username: lowercase alphanumeric, underscores, hyphens, 3-30 chars
    const isValidUsername = /^[a-z0-9_-]{3,30}$/.test(sanitizedUsername)

    if (!isValidUsername) {
      console.warn(
        `⚠️ Invalid username format: "${data.username}" (normalized: "${sanitizedUsername}") for user ${data.id}. Skipping username update.`,
      )
    } else {
      displayName = sanitizedUsername
    }
  }

  if (displayName) {
    // Use case-insensitive search to prevent duplicates with different casing
    const existingUserWithName = await prisma.user.findFirst({
      where: {
        name: { equals: displayName, mode: 'insensitive' },
        clerkId: { not: data.id },
      },
    })

    if (existingUserWithName) {
      console.warn(
        `⚠️ Username conflict: "${displayName}" already exists for another user. Skipping username update for user ${data.id}`,
      )
      displayName = null
    }
  }

  const updateData = {
    email: primaryEmail.email_address,
    ...(displayName !== null && { name: displayName }),
    profileImage: data.image_url ?? null,
  }

  const user = await prisma.user
    .update({ where: { clerkId: data.id }, data: updateData, select: { id: true, role: true } })
    .catch((error: unknown) => {
      console.error('❌ Failed to update user in database:', error)
      throw error
    })

  // The database owns roles. A Clerk role that differs, such as a late write from an older role
  // change, is overwritten with the stored role instead of being copied into the database.
  const clerkRole = data.public_metadata?.role
  if (clerkRole === user.role) return
  await new UserRepository(prisma).publishStoredRole(user.id, async (stored) => {
    if (stored.role !== clerkRole) await publishRoleToClerk(stored.clerkId, stored.role)
  })
}

async function handleUserDeleted(data: ClerkWebhookEvent['data']) {
  try {
    await new AccountDeletionService(new AccountDeletionRepository(prisma)).deleteAccountData({
      clerkId: data.id,
    })
  } catch (error) {
    console.error('❌ Failed to delete user from database:', error)
    throw error
  }
}

export async function POST(request: NextRequest) {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET

  if (!WEBHOOK_SECRET) {
    console.error('❌ Missing CLERK_WEBHOOK_SECRET environment variable')
    return NextResponse.json({ error: 'Missing webhook secret' }, { status: 500 })
  }

  let evt: ClerkWebhookEvent
  try {
    evt = (await verifyWebhook(request, {
      signingSecret: WEBHOOK_SECRET,
    })) as ClerkWebhookEvent
  } catch (err) {
    console.error('❌ Error verifying webhook:', err)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  const { data, type } = evt

  try {
    switch (type) {
      case 'user.created':
        await handleUserCreated(data)
        break
      case 'user.updated':
        await handleUserUpdated(data)
        break
      case 'user.deleted':
        await handleUserDeleted(data)
        break
      default:
        console.log(`Unhandled webhook type: ${type}`)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error(`❌ Error handling webhook ${type}:`, error)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
