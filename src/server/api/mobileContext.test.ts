import { describe, expect, it, vi, beforeEach } from 'vitest'
import { Role } from '@orm/client'
import type { FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch'

const authorizeApiKeyMock = vi.hoisted(() => vi.fn())
const consumeRequestMock = vi.hoisted(() => vi.fn())
const verifyTokenMock = vi.hoisted(() => vi.fn())
const prismaMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
  },
  rolePermission: {
    findMany: vi.fn(),
  },
}))

vi.mock('@clerk/backend', () => ({
  verifyToken: verifyTokenMock,
}))

vi.mock('@/server/db', () => ({
  prisma: prismaMock,
}))

vi.mock('@/server/services/api-access.service', () => ({
  ApiAccessService: vi.fn().mockImplementation(function MockApiAccessService() {
    return {
      authorize: authorizeApiKeyMock,
      consumeRequest: consumeRequestMock,
    }
  }),
}))

const {
  createMobileTRPCFetchContext,
  createMobileTRPCRouter,
  mobileAdminProcedure,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} = await import('./mobileContext')

const accessRouter = createMobileTRPCRouter({
  public: mobilePublicProcedure.query(() => 'ok'),
  protected: mobileProtectedProcedure.query(() => 'ok'),
  admin: mobileAdminProcedure.query(() => 'ok'),
})

function createFetchContextOptions(headers: HeadersInit = {}): FetchCreateContextFnOptions {
  const req = new Request('https://www.emuready.com/api/mobile/trpc/games.get', { headers })

  return {
    req,
    resHeaders: new Headers(),
    info: {
      accept: null,
      type: 'query',
      isBatchCall: false,
      calls: [],
      connectionParams: null,
      signal: req.signal,
      url: new URL(req.url),
    },
  }
}

describe('createMobileTRPCFetchContext', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('allows anonymous public mobile requests when no API key is provided', async () => {
    const context = await createMobileTRPCFetchContext(createFetchContextOptions())

    expect(context.session).toBeNull()
    expect(context.apiKey).toBeNull()
    expect(authorizeApiKeyMock).not.toHaveBeenCalled()
  })

  it('ignores an invalid x-api-key so public mobile requests still work anonymously', async () => {
    authorizeApiKeyMock.mockResolvedValue(null)

    const context = await createMobileTRPCFetchContext(
      createFetchContextOptions({ 'x-api-key': 'invalid-key' }),
    )

    expect(context.session).toBeNull()
    expect(context.apiKey).toBeNull()
    expect(authorizeApiKeyMock).toHaveBeenCalledWith('invalid-key')
  })

  it('keeps explicit Authorization ApiKey credentials strict', async () => {
    authorizeApiKeyMock.mockResolvedValue(null)

    await expect(
      createMobileTRPCFetchContext(
        createFetchContextOptions({ authorization: 'ApiKey invalid-key' }),
      ),
    ).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      message: 'Invalid API key',
    })

    expect(authorizeApiKeyMock).toHaveBeenCalledWith('invalid-key')
  })

  it('uses a valid Bearer token even when the optional x-api-key is invalid', async () => {
    authorizeApiKeyMock.mockResolvedValue(null)
    verifyTokenMock.mockResolvedValue({ sub: 'clerk-user-1' })
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: 'user-1',
      email: 'user@example.com',
      name: 'Test User',
      role: Role.USER,
      settings: { showNsfw: false },
    })
    prismaMock.rolePermission.findMany.mockResolvedValue([
      { permission: { key: 'view_statistics' } },
    ])

    const context = await createMobileTRPCFetchContext(
      createFetchContextOptions({
        authorization: 'Bearer valid-token',
        'x-api-key': 'stale-app-key',
      }),
    )

    expect(context.session?.user.id).toBe('user-1')
    expect(context.apiKey).toBeNull()
    expect(authorizeApiKeyMock).toHaveBeenCalledWith('stale-app-key')
    expect(verifyTokenMock).toHaveBeenCalledWith(
      'valid-token',
      expect.objectContaining({
        clockSkewInMs: 60000,
        skipJwksCache: false,
      }),
    )
  })

  describe('when a valid API key and a Bearer token are both possible', () => {
    const apiKeyOwner = {
      id: 'key-owner',
      email: 'owner@example.com',
      name: 'Key Owner',
      role: Role.DEVELOPER,
      settings: { showNsfw: true },
    }
    const validApiKey = { id: 'api-key-1', user: apiKeyOwner }
    const signedInUser = {
      id: 'user-1',
      email: 'user@example.com',
      name: 'Test User',
      role: Role.USER,
      settings: { showNsfw: false },
    }

    beforeEach(() => {
      prismaMock.rolePermission.findMany.mockResolvedValue([])
    })

    it('uses the signed-in Bearer user and keeps the API key for rate limiting', async () => {
      authorizeApiKeyMock.mockResolvedValue(validApiKey)
      verifyTokenMock.mockResolvedValue({ sub: 'clerk-user-1' })
      prismaMock.user.findUnique.mockResolvedValueOnce(signedInUser)

      const context = await createMobileTRPCFetchContext(
        createFetchContextOptions({
          authorization: 'Bearer valid-token',
          'x-api-key': 'valid-app-key',
        }),
      )

      expect(context.session?.user.id).toBe('user-1')
      expect(context.session?.user.role).toBe(Role.USER)
      expect(context.viewerId).toBe('user-1')
      expect(context.apiKey).toBe(validApiKey)
    })

    it.each([
      ['x-api-key', { 'x-api-key': 'valid-app-key' }],
      ['Authorization', { authorization: 'ApiKey valid-app-key' }],
    ])('signs nobody in for a valid API key sent as %s', async (_header, headers) => {
      authorizeApiKeyMock.mockResolvedValue(validApiKey)

      const context = await createMobileTRPCFetchContext(createFetchContextOptions(headers))

      expect(context.session).toBeNull()
      expect(context.viewerId).toBeNull()
      expect(context.apiKey).toBe(validApiKey)
      expect(prismaMock.user.findUnique).not.toHaveBeenCalled()
    })

    it.each(['x-api-key', 'authorization'])(
      'refuses protected and admin procedures for a super admin API key sent as %s',
      async (header) => {
        authorizeApiKeyMock.mockResolvedValue({
          id: 'api-key-2',
          user: { ...apiKeyOwner, role: Role.SUPER_ADMIN },
        })
        const rawKey = header === 'authorization' ? 'ApiKey valid-app-key' : 'valid-app-key'
        const context = await createMobileTRPCFetchContext(
          createFetchContextOptions({ [header]: rawKey }),
        )
        const caller = accessRouter.createCaller(context)

        await expect(caller.public()).resolves.toBe('ok')
        await expect(caller.protected()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
        await expect(caller.admin()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
        expect(consumeRequestMock).toHaveBeenCalledTimes(3)
      },
    )

    it('uses the Bearer user when no API key is sent', async () => {
      verifyTokenMock.mockResolvedValue({ sub: 'clerk-user-1' })
      prismaMock.user.findUnique.mockResolvedValueOnce(signedInUser)

      const context = await createMobileTRPCFetchContext(
        createFetchContextOptions({ authorization: 'Bearer valid-token' }),
      )

      expect(context.session?.user.id).toBe('user-1')
      expect(context.viewerId).toBe('user-1')
      expect(context.apiKey).toBeNull()
      expect(authorizeApiKeyMock).not.toHaveBeenCalled()
    })

    it('does not fall back to the API key owner when the Bearer user has no account', async () => {
      authorizeApiKeyMock.mockResolvedValue(validApiKey)
      verifyTokenMock.mockResolvedValue({ sub: 'clerk-unknown' })
      prismaMock.user.findUnique.mockResolvedValueOnce(null)

      const context = await createMobileTRPCFetchContext(
        createFetchContextOptions({
          authorization: 'Bearer valid-token',
          'x-api-key': 'valid-app-key',
        }),
      )

      expect(context.session).toBeNull()
      expect(context.viewerId).toBeNull()
      expect(context.apiKey).toBe(validApiKey)
    })

    it('does not fall back to the API key owner when the Bearer token is invalid', async () => {
      authorizeApiKeyMock.mockResolvedValue(validApiKey)
      verifyTokenMock.mockRejectedValue(new Error('Token expired'))

      const context = await createMobileTRPCFetchContext(
        createFetchContextOptions({
          authorization: 'Bearer expired-token',
          'x-api-key': 'valid-app-key',
        }),
      )

      expect(context.session).toBeNull()
      expect(context.viewerId).toBeNull()
      expect(context.apiKey).toBe(validApiKey)
      expect(prismaMock.user.findUnique).not.toHaveBeenCalled()
    })
  })
})
