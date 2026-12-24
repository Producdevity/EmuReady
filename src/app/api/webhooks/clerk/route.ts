import { isClerkAPIResponseError } from '@clerk/nextjs/errors'
import { clerkClient, type User } from '@clerk/nextjs/server'
import { verifyWebhook, type WebhookEvent } from '@clerk/nextjs/webhooks'
import { NextResponse } from 'next/server'
import { UserRepository } from '@/features/users/server/user.repository'
import {
  type ClerkUserId,
  ClerkUserIdSchema,
  type ClerkUserUpdated,
  ClerkUserUpdatedSchema,
} from '@/schemas/clerkWebhook'
import { createAccountDeletionService } from '@/server/api/users-composition'
import { prisma } from '@/server/db'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { publishRoleToClerk } from '@/server/utils/roleSync'
import { Prisma, Role } from '@orm'
import type { NextRequest } from 'next/server'

function displayNameFrom(username: string | null | undefined, clerkId: string): string | null {
  if (!username) return null
  const name = username.trim().toLowerCase()
  if (/^[a-z0-9_-]{3,30}$/.test(name)) return name
  console.warn(`⚠️ Username "${username}" of user ${clerkId} can't be used as a display name.`)
  return null
}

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
    console.error('❌ No primary email found for user:', data.id)
    return
  }

  const role =
    Object.values(Role).find((role) => role === clerkUser.publicMetadata.role) ?? Role.USER

  try {
    await prisma.user.create({
      data: {
        clerkId: data.id,
        email: primaryEmail.emailAddress,
        name: displayNameFrom(clerkUser.username, data.id),
        profileImage: clerkUser.imageUrl ?? null,
        role: role,
        settings: { create: {} },
      },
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

// Users change their display name on EmuReady, so Clerk's username never replaces a stored one.
async function fillEmptyDisplayName(data: ClerkUserUpdated, emptyName: string | null) {
  const name = displayNameFrom(data.username, data.id)
  if (name === null) return

  const owner = await prisma.user.findFirst({
    where: {
      name: { equals: name, mode: Prisma.QueryMode.insensitive },
      clerkId: { not: data.id },
    },
    select: { id: true },
  })
  if (owner) {
    console.warn(`⚠️ Display name "${name}" is taken. User ${data.id} keeps an empty name.`)
    return
  }
  await prisma.user.updateMany({ where: { clerkId: data.id, name: emptyName }, data: { name } })
}

async function handleUserUpdated(data: ClerkUserUpdated) {
  const primaryEmail = data.primary_email_address_id
    ? data.email_addresses.find((email) => email.id === data.primary_email_address_id)
    : data.email_addresses[0]

  if (!primaryEmail) {
    console.error('❌ No primary email found for user:', data.id)
    return
  }

  const user = await prisma.user
    .update({
      where: { clerkId: data.id },
      data: { email: primaryEmail.email_address, profileImage: data.image_url ?? null },
      select: { id: true, name: true, role: true },
    })
    .catch((error: unknown) => {
      console.error('❌ Failed to update user in database:', error)
      throw error
    })

  if (!user.name) await fillEmptyDisplayName(data, user.name)

  // The database owns roles. A Clerk role that differs, such as a late write from an older role
  // change, is overwritten with the stored role instead of being copied into the database.
  const clerkRole = data.public_metadata?.role
  if (clerkRole === user.role) return
  await new UserRepository(prisma).publishStoredRole(user.id, async (stored) => {
    if (stored.role !== clerkRole) await publishRoleToClerk(stored.clerkId, stored.role)
  })
}

async function handleUserDeleted(data: ClerkUserId) {
  try {
    await createAccountDeletionService(prisma).deleteAccountData({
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

  let evt: WebhookEvent
  try {
    evt = await verifyWebhook(request, { signingSecret: WEBHOOK_SECRET })
  } catch (err) {
    console.error('❌ Error verifying webhook:', err)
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
        console.log(`Unhandled webhook type: ${type}`)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error(`❌ Error handling webhook ${type}:`, error)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
