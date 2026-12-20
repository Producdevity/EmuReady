import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ERROR_MESSAGES } from '@/lib/errors'
import {
  invalidateGame,
  revalidateByTag,
  withdrawGameFromPublicCaches,
} from '@/server/cache/invalidation'
import { prisma as database } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm'
import { gamesRouter } from './games'

const mocks = vi.hoisted(() => ({
  db: {},
  checkSpamContent: vi.fn().mockResolvedValue(undefined),
  getSubmissionBalance: vi.fn().mockResolvedValue({
    gamesCount: 0,
    listingsCount: 1,
    pcListingsCount: 0,
    totalListingsCount: 1,
    buffer: 2,
    canSubmitGame: true,
    reportsNeeded: 0,
  }),
  gameStatsCacheDelete: vi.fn(),
}))

vi.mock('@/server/db', () => ({ prisma: mocks.db }))

vi.mock('@/server/utils/spam-check', () => ({
  checkSpamContent: mocks.checkSpamContent,
}))

vi.mock('@/server/utils/submission-balance', () => ({
  getSubmissionBalance: mocks.getSubmissionBalance,
}))

vi.mock('@/server/utils/cache', () => ({
  gameStatsCache: { delete: mocks.gameStatsCacheDelete, get: vi.fn(), set: vi.fn() },
}))

vi.mock('@/server/cache/invalidation', () => ({
  invalidateGame: vi.fn().mockResolvedValue(undefined),
  invalidateGameRelatedContent: vi.fn().mockResolvedValue(undefined),
  invalidateListPages: vi.fn().mockResolvedValue(undefined),
  invalidateSitemap: vi.fn().mockResolvedValue(undefined),
  revalidateByTag: vi.fn().mockResolvedValue(undefined),
  withdrawGameFromPublicCaches: vi.fn().mockResolvedValue(undefined),
}))

const USER_ID = '00000000-0000-4000-a000-000000000001'
const SYSTEM_ID = '00000000-0000-4000-a000-000000000010'
const GAME_ID = '00000000-0000-4000-a000-000000000020'

function createMockPrisma() {
  return {
    system: {
      findUnique: vi.fn().mockResolvedValue({ id: SYSTEM_ID, name: 'Nintendo Switch' }),
    },
    game: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({
        id: GAME_ID,
        title: 'Amazing!! This runs perfectly!!',
        systemId: SYSTEM_ID,
        status: ApprovalStatus.PENDING,
        system: { id: SYSTEM_ID, name: 'Nintendo Switch' },
        submitter: { id: USER_ID, name: 'Test User' },
      }),
    },
  }
}

function createCaller(overrides: { role?: Role; permissions?: string[] } = {}) {
  const prisma = Object.assign(mocks.db, createMockPrisma())
  return {
    caller: gamesRouter.createCaller({
      session: {
        user: {
          id: USER_ID,
          email: 'test@test.com',
          name: 'Test User',
          role: overrides.role ?? Role.USER,
          permissions: overrides.permissions ?? [],
          showNsfw: false,
        },
      },
      prisma: database,
      headers: new Headers(),
    }),
    prisma,
  }
}

describe('games router', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('create', () => {
    it('passes a human verification token to the spam check when retrying game creation', async () => {
      const { caller, prisma } = createCaller()

      await caller.create({
        title: 'Amazing!! This runs perfectly!!',
        systemId: SYSTEM_ID,
        humanVerificationToken: 'verification-token',
      })

      expect(mocks.checkSpamContent).toHaveBeenCalledWith({
        prisma,
        userId: USER_ID,
        content: 'Amazing!! This runs perfectly!!',
        entityType: 'game',
        challengeMode: 'challenge',
        enableRateLimiting: false,
        enableDuplicateDetection: false,
        humanVerificationToken: 'verification-token',
        headers: expect.any(Headers),
      })
      expect(prisma.game.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.not.objectContaining({ humanVerificationToken: expect.anything() }),
        }),
      )
      expect(mocks.gameStatsCacheDelete).toHaveBeenCalled()
    })

    it('rejects arbitrary image URLs for regular users', async () => {
      const { caller, prisma } = createCaller()

      await expect(
        caller.create({
          title: 'Game With Arbitrary Art',
          systemId: SYSTEM_ID,
          imageUrl: 'https://example.com/game.jpg',
        }),
      ).rejects.toThrow(ERROR_MESSAGES.FORBIDDEN)

      expect(prisma.game.create).not.toHaveBeenCalled()
    })

    it('allows provider image URLs for regular users', async () => {
      const { caller, prisma } = createCaller()

      await caller.create({
        title: 'Game With Provider Art',
        systemId: SYSTEM_ID,
        imageUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/game.jpg',
      })

      expect(prisma.game.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            imageUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/game.jpg',
          }),
        }),
      )
    })
  })
  describe('update', () => {
    const existingGame = {
      id: GAME_ID,
      title: 'Regular Game',
      systemId: SYSTEM_ID,
      isErotic: false,
      system: { id: SYSTEM_ID, name: 'Nintendo Switch' },
    }

    function updateCaller(isEroticAfterUpdate: boolean) {
      const { caller, prisma } = createCaller({ permissions: [PERMISSIONS.EDIT_GAMES] })
      Object.assign(prisma.game, {
        findUnique: vi.fn().mockResolvedValue(existingGame),
        update: vi.fn().mockResolvedValue({
          id: GAME_ID,
          title: existingGame.title,
          systemId: SYSTEM_ID,
          imageUrl: null,
          boxartUrl: null,
          bannerUrl: null,
          isErotic: isEroticAfterUpdate,
        }),
      })
      return caller
    }

    it('withdraws cached previews and sitemaps when a game is marked adult', async () => {
      await updateCaller(true).update({
        id: GAME_ID,
        title: existingGame.title,
        systemId: SYSTEM_ID,
        isErotic: true,
      })

      expect(withdrawGameFromPublicCaches).toHaveBeenCalledWith(GAME_ID)
      expect(invalidateGame).not.toHaveBeenCalled()
      expect(revalidateByTag).not.toHaveBeenCalledWith(`game-${GAME_ID}`)
    })

    it('keeps the regular invalidation when the classification is unchanged', async () => {
      await updateCaller(false).update({
        id: GAME_ID,
        title: existingGame.title,
        systemId: SYSTEM_ID,
        isErotic: false,
      })

      expect(withdrawGameFromPublicCaches).not.toHaveBeenCalled()
      expect(invalidateGame).toHaveBeenCalledWith(GAME_ID)
    })
  })
})
