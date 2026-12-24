import { createClerkClient } from '@clerk/backend'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Role } from '@orm'
import { POST } from './route'
import type * as ClerkWebhooks from '@clerk/nextjs/webhooks'

const mocks = vi.hoisted(() => ({
  verifyWebhook: vi.fn(),
  getUser: vi.fn(),
  deleteAccountData: vi.fn(),
  publishStoredRole: vi.fn(),
  publishRoleToClerk: vi.fn(),
  user: {
    create: vi.fn(),
    deleteMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
}))

vi.mock('@clerk/nextjs/webhooks', async () => {
  const actual = await vi.importActual<typeof ClerkWebhooks>('@clerk/nextjs/webhooks')
  return { ...actual, verifyWebhook: mocks.verifyWebhook }
})

vi.mock('@/server/db', () => ({ prisma: { user: mocks.user } }))

vi.mock('@clerk/nextjs/server', () => ({
  clerkClient: async () => ({ users: { getUser: mocks.getUser } }),
}))

vi.mock('@/features/users/server/user.repository', () => ({
  UserRepository: class {
    publishStoredRole = mocks.publishStoredRole
  },
}))

vi.mock('@/server/utils/roleSync', () => ({ publishRoleToClerk: mocks.publishRoleToClerk }))

vi.mock('@/features/accounts/server/account-deletion.service', () => ({
  AccountDeletionService: class {
    deleteAccountData = mocks.deleteAccountData
  },
}))

const request = new NextRequest('http://localhost/api/webhooks/clerk', { method: 'POST' })

function createdEvent() {
  return {
    type: 'user.created',
    data: {
      id: 'user_clerk_1',
      username: 'TestUser',
      primary_email_address_id: 'email_1',
      email_addresses: [{ id: 'email_1', email_address: 'test@example.com' }],
      image_url: 'https://example.com/avatar.png',
      public_metadata: {},
    },
  }
}

function updatedEvent(role?: string) {
  return {
    ...createdEvent(),
    type: 'user.updated',
    data: { ...createdEvent().data, public_metadata: role ? { role } : {} },
  }
}

// The stored row read under the user's row lock when the webhook reconciles Clerk.
function storedRole(role: string) {
  mocks.publishStoredRole.mockImplementationOnce(
    async (
      _userId: string,
      publish: (stored: { role: string; clerkId: string }) => Promise<void>,
    ) => {
      await publish({ role, clerkId: 'user_clerk_1' })
      return role
    },
  )
}

function currentClerkUser() {
  return {
    id: 'user_clerk_1',
    username: 'TestUser',
    primaryEmailAddressId: 'email_1',
    emailAddresses: [{ id: 'email_1', emailAddress: 'test@example.com' }],
    imageUrl: 'https://example.com/avatar.png',
    publicMetadata: {},
  }
}

function rejectClerkLookup(status: number) {
  const clerk = createClerkClient({ secretKey: 'sk_test_webhook_fixture' })
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(
      JSON.stringify({ errors: [{ code: 'resource_not_found', message: 'Lookup failed' }] }),
      {
        status,
      },
    ),
  )
  mocks.getUser.mockImplementationOnce((id: string) => clerk.users.getUser(id))
}

describe('Clerk webhook route', () => {
  beforeEach(() => {
    vi.stubEnv('CLERK_WEBHOOK_SECRET', 'whsec_test')
    mocks.verifyWebhook.mockReset()
    mocks.getUser.mockReset().mockResolvedValue(currentClerkUser())
    mocks.user.create.mockReset()
    mocks.user.deleteMany.mockReset()
    mocks.deleteAccountData.mockReset()
    mocks.publishStoredRole.mockReset()
    mocks.publishRoleToClerk.mockReset()
    mocks.user.findFirst.mockReset().mockResolvedValue(null)
    mocks.user.findUnique.mockReset()
    mocks.user.update.mockReset()
    mocks.user.updateMany.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('creates a new user once', async () => {
    mocks.verifyWebhook.mockResolvedValueOnce(createdEvent())
    mocks.user.findUnique.mockResolvedValueOnce(null)
    mocks.user.create.mockResolvedValueOnce({ id: 'database_user_1' })

    const response = await POST(request)

    expect(response.status).toBe(200)
    expect(mocks.user.create).toHaveBeenCalledOnce()
  })

  it('accepts a repeated user.created event without creating the user again', async () => {
    mocks.verifyWebhook.mockResolvedValueOnce(createdEvent())
    mocks.user.findUnique.mockResolvedValueOnce({ id: 'database_user_1' })

    const response = await POST(request)

    expect(response.status).toBe(200)
    expect(mocks.user.create).not.toHaveBeenCalled()
    expect(mocks.getUser).not.toHaveBeenCalled()
  })

  it('uses current Clerk identity data instead of a delayed creation payload', async () => {
    mocks.verifyWebhook.mockResolvedValueOnce(createdEvent())
    mocks.user.findUnique.mockResolvedValueOnce(null)
    mocks.getUser.mockResolvedValueOnce({
      ...currentClerkUser(),
      username: 'CurrentUser',
      primaryEmailAddressId: 'email_current',
      emailAddresses: [
        { id: 'email_1', emailAddress: 'old@example.com' },
        { id: 'email_current', emailAddress: 'current@example.com' },
      ],
      imageUrl: 'https://example.com/current.png',
      publicMetadata: { role: Role.MODERATOR },
    })
    mocks.user.create.mockResolvedValueOnce({ id: 'database_user_1' })

    expect((await POST(request)).status).toBe(200)
    expect(mocks.getUser).toHaveBeenCalledWith('user_clerk_1')
    expect(mocks.user.create).toHaveBeenCalledWith({
      data: {
        clerkId: 'user_clerk_1',
        email: 'current@example.com',
        name: 'currentuser',
        profileImage: 'https://example.com/current.png',
        role: Role.MODERATOR,
        settings: { create: {} },
      },
    })
  })

  it('does not recreate an account when user.created arrives after user.deleted', async () => {
    mocks.verifyWebhook
      .mockResolvedValueOnce({ type: 'user.deleted', data: { id: 'user_clerk_1' } })
      .mockResolvedValueOnce(createdEvent())
    mocks.deleteAccountData.mockResolvedValueOnce(undefined)
    mocks.user.findUnique.mockResolvedValueOnce(null)
    rejectClerkLookup(404)

    expect((await POST(request)).status).toBe(200)
    expect((await POST(request)).status).toBe(200)
    expect(mocks.deleteAccountData).toHaveBeenCalledWith({ clerkId: 'user_clerk_1' })
    expect(mocks.getUser).toHaveBeenCalledWith('user_clerk_1')
    expect(mocks.user.create).not.toHaveBeenCalled()
  })

  it('requests webhook retry when Clerk cannot establish that the identity is deleted', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mocks.verifyWebhook.mockResolvedValueOnce(createdEvent())
    mocks.user.findUnique.mockResolvedValueOnce(null)
    rejectClerkLookup(403)

    expect((await POST(request)).status).toBe(500)
    expect(mocks.user.create).not.toHaveBeenCalled()
  })

  it('accepts a concurrent duplicate after the competing create wins', async () => {
    const uniqueConstraintError = new Error('Unique constraint failed')
    Object.assign(uniqueConstraintError, { code: 'P2002' })
    mocks.verifyWebhook.mockResolvedValueOnce(createdEvent())
    mocks.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'database_user_1' })
    mocks.user.create.mockRejectedValueOnce(uniqueConstraintError)

    const response = await POST(request)

    expect(response.status).toBe(200)
  })

  it('rejects an email collision that belongs to another Clerk user', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const uniqueConstraintError = new Error('Unique constraint failed')
    Object.assign(uniqueConstraintError, { code: 'P2002' })
    mocks.verifyWebhook.mockResolvedValueOnce(createdEvent())
    mocks.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null)
    mocks.user.create.mockRejectedValueOnce(uniqueConstraintError)

    const response = await POST(request)

    expect(response.status).toBe(500)
    expect(consoleError).toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('accepts a repeated user.deleted event when the user is already absent', async () => {
    mocks.verifyWebhook.mockResolvedValueOnce({
      type: 'user.deleted',
      data: { id: 'user_clerk_1', email_addresses: [] },
    })
    mocks.deleteAccountData.mockResolvedValueOnce(undefined)

    const response = await POST(request)

    expect(response.status).toBe(200)
    expect(mocks.deleteAccountData).toHaveBeenCalledWith({ clerkId: 'user_clerk_1' })
  })

  it.each([
    { type: 'user.created', data: {} },
    { type: 'user.updated', data: { id: 'user_clerk_1' } },
    { type: 'user.deleted', data: { object: 'user', deleted: true } },
  ])('changes nothing for an incomplete $type event', async (event) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mocks.verifyWebhook.mockResolvedValueOnce(event)

    expect((await POST(request)).status).toBe(500)
    expect(mocks.user.findUnique).not.toHaveBeenCalled()
    expect(mocks.user.update).not.toHaveBeenCalled()
    expect(mocks.deleteAccountData).not.toHaveBeenCalled()
  })

  it('does not acknowledge a deletion whose transaction failed', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mocks.verifyWebhook.mockResolvedValueOnce({
      type: 'user.deleted',
      data: { id: 'user_clerk_1' },
    })
    mocks.deleteAccountData.mockRejectedValueOnce(new Error('Database unavailable'))
    expect((await POST(request)).status).toBe(500)
    consoleError.mockRestore()
  })
  it('never copies a Clerk role into the database and restores the stored role in Clerk', async () => {
    mocks.verifyWebhook.mockResolvedValueOnce(updatedEvent(Role.ADMIN))
    mocks.user.update.mockResolvedValueOnce({
      id: 'database_user_1',
      name: 'Test User',
      role: Role.USER,
    })
    storedRole(Role.USER)

    const response = await POST(request)

    expect(response.status).toBe(200)
    expect(mocks.user.update.mock.calls[0]?.[0].data).not.toHaveProperty('role')
    expect(mocks.publishStoredRole).toHaveBeenCalledWith('database_user_1', expect.any(Function))
    expect(mocks.publishRoleToClerk).toHaveBeenCalledExactlyOnceWith('user_clerk_1', Role.USER)
  })

  it('leaves Clerk alone when its role matches the stored role', async () => {
    mocks.verifyWebhook.mockResolvedValueOnce(updatedEvent(Role.MODERATOR))
    mocks.user.update.mockResolvedValueOnce({
      id: 'database_user_1',
      name: 'Test User',
      role: Role.MODERATOR,
    })

    const response = await POST(request)

    expect(response.status).toBe(200)
    expect(mocks.publishStoredRole).not.toHaveBeenCalled()
    expect(mocks.publishRoleToClerk).not.toHaveBeenCalled()
  })

  it('skips the Clerk write when the stored role caught up before the lock was taken', async () => {
    mocks.verifyWebhook.mockResolvedValueOnce(updatedEvent(Role.ADMIN))
    mocks.user.update.mockResolvedValueOnce({
      id: 'database_user_1',
      name: 'Test User',
      role: Role.USER,
    })
    storedRole(Role.ADMIN)

    const response = await POST(request)

    expect(response.status).toBe(200)
    expect(mocks.publishRoleToClerk).not.toHaveBeenCalled()
  })

  it('keeps the display name a user chose on EmuReady', async () => {
    mocks.verifyWebhook.mockResolvedValueOnce(updatedEvent(Role.USER))
    mocks.user.update.mockResolvedValueOnce({
      id: 'database_user_1',
      name: 'The Tester',
      role: Role.USER,
    })

    const response = await POST(request)

    expect(response.status).toBe(200)
    expect(mocks.user.update.mock.calls[0]?.[0].data).toEqual({
      email: 'test@example.com',
      profileImage: 'https://example.com/avatar.png',
    })
    expect(mocks.user.updateMany).not.toHaveBeenCalled()
  })

  it.each([null, ''])('fills the empty display name %j with the Clerk username', async (name) => {
    mocks.verifyWebhook.mockResolvedValueOnce(updatedEvent(Role.USER))
    mocks.user.update.mockResolvedValueOnce({ id: 'database_user_1', name, role: Role.USER })

    await POST(request)

    expect(mocks.user.updateMany).toHaveBeenCalledExactlyOnceWith({
      where: { clerkId: 'user_clerk_1', name },
      data: { name: 'testuser' },
    })
  })

  it('leaves the display name empty when another user has it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.verifyWebhook.mockResolvedValueOnce(updatedEvent(Role.USER))
    mocks.user.update.mockResolvedValueOnce({ id: 'database_user_1', name: null, role: Role.USER })
    mocks.user.findFirst.mockResolvedValueOnce({ id: 'database_user_2' })

    const response = await POST(request)

    expect(response.status).toBe(200)
    expect(mocks.user.updateMany).not.toHaveBeenCalled()
  })
})
