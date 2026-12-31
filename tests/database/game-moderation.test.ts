import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { GameModerationRepository } from '@/features/games/moderation/server/game-moderation.repository'
import { GameModerationService } from '@/features/games/moderation/server/game-moderation.service'
import { GAME_STATS_CACHE_KEY } from '@/features/games/server/game-stats-cache'
import { gamesRouter } from '@/server/api/routers/games'
import { createActorFromSession } from '@/server/auth/actor'
import {
  invalidateGameRelatedContent,
  invalidateSitemap,
  revalidateByTag,
} from '@/server/cache/invalidation'
import { gameStatsCache } from '@/server/utils/cache'
import { PERMISSIONS } from '@/utils/permission-system'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  Role,
  TrustAction,
} from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('@/server/cache/invalidation', () => ({
  invalidateGameRelatedContent: vi.fn(),
  invalidateSitemap: vi.fn(),
  revalidateByTag: vi.fn(),
}))

const fixtures = createRepositoryFixtures('game-moderation')
const { db, prefix } = fixtures

afterAll(async () => {
  const games = await db.game.findMany({
    where: { title: { startsWith: prefix } },
    select: { id: true },
  })
  await db.notificationEvent.deleteMany({
    where: {
      subjectType: NotificationSubjectType.GAME,
      subjectId: { in: games.map((game) => game.id) },
    },
  })
  await fixtures.cleanup()
})

beforeEach(() => {
  vi.clearAllMocks()
  gameStatsCache.set(GAME_STATS_CACHE_KEY, { pending: 1, approved: 1, rejected: 1, total: 3 })
})

async function createModerator(role: Role = Role.ADMIN) {
  return fixtures.createUser({ role })
}

function callerFor(
  user: { id: string; role: Role },
  permissions: string[] = [PERMISSIONS.APPROVE_GAMES],
) {
  return gamesRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    session: {
      user: {
        id: user.id,
        name: 'Moderator',
        email: 'moderator@example.invalid',
        role: user.role,
        permissions,
        showNsfw: false,
      },
    },
  })
}

async function createSubmission(
  options: { status?: ApprovalStatus; submitter?: { id: string } | null } = {},
) {
  const submitter =
    options.submitter === undefined ? await fixtures.createUser() : options.submitter
  const game = await fixtures.createGame({
    status: options.status ?? ApprovalStatus.PENDING,
    submittedBy: submitter?.id ?? null,
  })
  return { game, submitter }
}

function gameRow(id: string) {
  return db.game.findUniqueOrThrow({ where: { id } })
}

function reviewNotices(gameId: string) {
  return db.notificationEvent.findMany({
    where: {
      type: NotificationEventType.GAME_SUBMISSION_REVIEWED,
      subjectType: NotificationSubjectType.GAME,
      subjectId: gameId,
    },
  })
}

function trustLogs(userId: string) {
  return db.trustActionLog.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } })
}

async function trustScore(userId: string) {
  return (await db.user.findUniqueOrThrow({ where: { id: userId } })).trustScore
}

describe('reviewing one submitted game', () => {
  it('approves a pending game and records the reviewer, the trust reward and the notice', async () => {
    const admin = await createModerator()
    const { game, submitter } = await createSubmission()
    const scoreBefore = await trustScore(submitter?.id ?? '')

    const result = await callerFor(admin).approveGame({
      id: game.id,
      status: ApprovalStatus.APPROVED,
    })

    const row = await gameRow(game.id)
    const logs = await trustLogs(submitter?.id ?? '')
    const notices = await reviewNotices(game.id)
    expect(result).toEqual({ status: ApprovalStatus.APPROVED })
    expect(row).toMatchObject({ status: ApprovalStatus.APPROVED, approvedBy: admin.id })
    expect(row.approvedAt).not.toBeNull()
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({
      action: TrustAction.GAME_SUBMISSION_APPROVED,
      weight: 3,
      metadata: { gameId: game.id, approvedBy: admin.id },
    })
    expect(await trustScore(submitter?.id ?? '')).toBe(scoreBefore + 3)
    expect(notices).toHaveLength(1)
    expect(notices[0]).toMatchObject({ actorId: admin.id, params: { status: 'APPROVED' } })
  })

  it('rejects a pending game, penalises the submitter and records the notice', async () => {
    const admin = await createModerator()
    const { game, submitter } = await createSubmission()
    const scoreBefore = await trustScore(submitter?.id ?? '')

    const result = await callerFor(admin).approveGame({
      id: game.id,
      status: ApprovalStatus.REJECTED,
    })

    const logs = await trustLogs(submitter?.id ?? '')
    expect(result).toEqual({ status: ApprovalStatus.REJECTED })
    expect((await gameRow(game.id)).status).toBe(ApprovalStatus.REJECTED)
    expect(logs[0]).toMatchObject({
      action: TrustAction.GAME_SUBMISSION_REJECTED,
      weight: -2,
      metadata: { gameId: game.id, rejectedBy: admin.id },
    })
    expect(await trustScore(submitter?.id ?? '')).toBe(scoreBefore - 2)
    expect(await reviewNotices(game.id)).toHaveLength(1)
  })

  it('reviews a game nobody submitted without a trust change or notice', async () => {
    const admin = await createModerator()
    const { game } = await createSubmission({ submitter: null })

    await callerFor(admin).approveGame({ id: game.id, status: ApprovalStatus.APPROVED })

    expect((await gameRow(game.id)).status).toBe(ApprovalStatus.APPROVED)
    expect(await reviewNotices(game.id)).toEqual([])
    expect(
      await db.trustActionLog.count({ where: { metadata: { path: ['gameId'], equals: game.id } } }),
    ).toBe(0)
  })

  it.each([ApprovalStatus.APPROVED, ApprovalStatus.REJECTED])(
    'refuses a game that was already %s and leaves it untouched',
    async (status) => {
      const admin = await createModerator()
      const { game, submitter } = await createSubmission({ status })

      await expect(
        callerFor(admin).approveGame({ id: game.id, status: ApprovalStatus.APPROVED }),
      ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'Game has already been processed' })

      expect((await gameRow(game.id)).status).toBe(status)
      expect(await trustLogs(submitter?.id ?? '')).toEqual([])
      expect(await reviewNotices(game.id)).toEqual([])
    },
  )

  it('reports an unknown game as not found', async () => {
    const admin = await createModerator()

    await expect(
      callerFor(admin).approveGame({ id: crypto.randomUUID(), status: ApprovalStatus.APPROVED }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('clears the cached game statistics once the decision is committed', async () => {
    const admin = await createModerator()
    const { game } = await createSubmission()

    await callerFor(admin).approveGame({ id: game.id, status: ApprovalStatus.APPROVED })

    expect(gameStatsCache.get(GAME_STATS_CACHE_KEY)).toBeUndefined()
  })

  it('keeps the cached statistics when the decision is refused', async () => {
    const admin = await createModerator()
    const { game } = await createSubmission({ status: ApprovalStatus.APPROVED })

    await expect(
      callerFor(admin).approveGame({ id: game.id, status: ApprovalStatus.APPROVED }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'Game has already been processed' })

    expect(gameStatsCache.get(GAME_STATS_CACHE_KEY)).toBeDefined()
  })

  it('refreshes the public pages of an approved game', async () => {
    const admin = await createModerator()
    const { game } = await createSubmission()

    await callerFor(admin).approveGame({ id: game.id, status: ApprovalStatus.APPROVED })

    expect(invalidateSitemap).toHaveBeenCalledOnce()
    expect(vi.mocked(revalidateByTag).mock.calls).toEqual([
      ['games'],
      [`game-${game.id}`],
      [`system-${game.systemId}`],
    ])
  })

  it('does not refresh public pages for a rejected submission', async () => {
    const admin = await createModerator()
    const { game } = await createSubmission()

    await callerFor(admin).approveGame({ id: game.id, status: ApprovalStatus.REJECTED })

    expect(invalidateSitemap).not.toHaveBeenCalled()
    expect(revalidateByTag).not.toHaveBeenCalled()
  })
})

describe('permissions', () => {
  it('refuses every action to an actor without the approve games permission', async () => {
    const admin = await createModerator()
    const { game, submitter } = await createSubmission()
    const service = new GameModerationService(new GameModerationRepository(db))
    const actor = createActorFromSession({
      user: { id: admin.id, role: Role.ADMIN, permissions: [] },
    })

    await expect(
      service.review(actor, { id: game.id, status: ApprovalStatus.APPROVED }),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' })
    await expect(service.approveMany(actor, [game.id])).rejects.toMatchObject({ kind: 'FORBIDDEN' })
    await expect(service.rejectMany(actor, [game.id])).rejects.toMatchObject({ kind: 'FORBIDDEN' })
    await expect(
      service.overrideStatus(actor, { gameId: game.id, newStatus: ApprovalStatus.APPROVED }),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' })

    expect((await gameRow(game.id)).status).toBe(ApprovalStatus.PENDING)
    expect(await trustLogs(submitter?.id ?? '')).toEqual([])
  })

  it('keeps the status override restricted to super admins and permission holders', async () => {
    const admin = await createModerator(Role.ADMIN)
    const { game } = await createSubmission()

    await expect(
      callerFor(admin).overrideStatus({ gameId: game.id, newStatus: ApprovalStatus.APPROVED }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })

    expect((await gameRow(game.id)).status).toBe(ApprovalStatus.PENDING)
  })

  it('lets a super admin without the permission override a status', async () => {
    const superAdmin = await createModerator(Role.SUPER_ADMIN)
    const { game } = await createSubmission()

    const result = await callerFor(superAdmin, []).overrideStatus({
      gameId: game.id,
      newStatus: ApprovalStatus.APPROVED,
    })

    expect(result).toEqual({ status: ApprovalStatus.APPROVED })
    expect((await gameRow(game.id)).status).toBe(ApprovalStatus.APPROVED)
  })
})

describe('reviewing several submitted games', () => {
  it.each(['bulkApproveGames', 'bulkRejectGames'] as const)(
    'rejects an empty %s request',
    async (procedure) => {
      const admin = await createModerator()

      await expect(callerFor(admin)[procedure]({ gameIds: [] })).rejects.toMatchObject({
        code: 'BAD_REQUEST',
      })
    },
  )

  it('approves only the pending games, rewards each submitter once and skips the rest', async () => {
    const admin = await createModerator()
    const first = await createSubmission()
    const second = await createSubmission()
    const anonymous = await createSubmission({ submitter: null })
    const alreadyRejected = await createSubmission({ status: ApprovalStatus.REJECTED })

    const result = await callerFor(admin).bulkApproveGames({
      gameIds: [
        first.game.id,
        second.game.id,
        anonymous.game.id,
        alreadyRejected.game.id,
        crypto.randomUUID(),
      ],
    })

    expect(result).toMatchObject({ success: true, approvedCount: 3 })
    expect((await gameRow(first.game.id)).status).toBe(ApprovalStatus.APPROVED)
    expect((await gameRow(anonymous.game.id)).approvedBy).toBe(admin.id)
    expect((await gameRow(alreadyRejected.game.id)).status).toBe(ApprovalStatus.REJECTED)
    const [log] = await trustLogs(first.submitter?.id ?? '')
    expect(log).toMatchObject({
      action: TrustAction.GAME_SUBMISSION_APPROVED,
      metadata: { gameId: first.game.id, bulkOperation: true, approvedBy: admin.id },
    })
    expect(await trustScore(second.submitter?.id ?? '')).toBe(3)
    expect(await trustLogs(alreadyRejected.submitter?.id ?? '')).toEqual([])
    expect(await reviewNotices(first.game.id)).toHaveLength(1)
    expect(await reviewNotices(anonymous.game.id)).toEqual([])
    expect(await reviewNotices(alreadyRejected.game.id)).toEqual([])
    expect(gameStatsCache.get(GAME_STATS_CACHE_KEY)).toBeUndefined()
  })

  it('rejects only the pending games and penalises each submitter', async () => {
    const admin = await createModerator()
    const first = await createSubmission()
    const approved = await createSubmission({ status: ApprovalStatus.APPROVED })

    const result = await callerFor(admin).bulkRejectGames({
      gameIds: [first.game.id, approved.game.id],
    })

    expect(result).toMatchObject({ success: true, rejectedCount: 1 })
    expect((await gameRow(first.game.id)).status).toBe(ApprovalStatus.REJECTED)
    expect((await gameRow(approved.game.id)).status).toBe(ApprovalStatus.APPROVED)
    expect(await trustScore(first.submitter?.id ?? '')).toBe(-2)
    expect(await trustScore(approved.submitter?.id ?? '')).toBe(0)
    expect((await reviewNotices(first.game.id))[0]).toMatchObject({
      params: { status: 'REJECTED' },
    })
  })

  it.each([
    ['bulkApproveGames', 'approve'],
    ['bulkRejectGames', 'reject'],
  ] as const)('refuses a %s request without any pending game', async (procedure, verb) => {
    const admin = await createModerator()
    const { game, submitter } = await createSubmission({ status: ApprovalStatus.APPROVED })

    await expect(callerFor(admin)[procedure]({ gameIds: [game.id] })).rejects.toThrow(
      `No valid pending games found to ${verb}`,
    )

    expect((await gameRow(game.id)).status).toBe(ApprovalStatus.APPROVED)
    expect(await trustLogs(submitter?.id ?? '')).toEqual([])
    expect(gameStatsCache.get(GAME_STATS_CACHE_KEY)).toBeDefined()
  })

  it('refreshes the public pages of every approved game', async () => {
    const admin = await createModerator()
    const first = await createSubmission()
    const second = await createSubmission()

    await callerFor(admin).bulkApproveGames({ gameIds: [first.game.id, second.game.id] })

    await vi.waitFor(() => expect(invalidateSitemap).toHaveBeenCalledOnce())
    const tags = vi.mocked(revalidateByTag).mock.calls.map(([tag]) => tag)
    expect(tags).toEqual(
      expect.arrayContaining(['games', `game-${first.game.id}`, `game-${second.game.id}`]),
    )
    expect(
      vi
        .mocked(invalidateGameRelatedContent)
        .mock.calls.map(([id]) => id)
        .sort(),
    ).toEqual([first.game.id, second.game.id].sort())
  })

  it('decides each game once when two moderators approve the same games at the same time', async () => {
    const first = await createModerator()
    const second = await createModerator()
    const submissions = await Promise.all(Array.from({ length: 4 }, () => createSubmission()))
    const gameIds = submissions.map((submission) => submission.game.id)

    const results = await Promise.allSettled([
      callerFor(first).bulkApproveGames({ gameIds }),
      callerFor(second).bulkApproveGames({ gameIds }),
    ])

    const approved = results.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value.approvedCount] : [],
    )
    expect(approved.reduce((sum, count) => sum + count, 0)).toBe(4)
    for (const submission of submissions) {
      expect(await trustLogs(submission.submitter?.id ?? '')).toHaveLength(1)
      expect(await reviewNotices(submission.game.id)).toHaveLength(1)
      expect(await trustScore(submission.submitter?.id ?? '')).toBe(3)
    }
  })
})

describe('overriding a status', () => {
  it.each([
    [ApprovalStatus.PENDING, ApprovalStatus.APPROVED],
    [ApprovalStatus.APPROVED, ApprovalStatus.REJECTED],
    [ApprovalStatus.REJECTED, ApprovalStatus.APPROVED],
  ])('moves a game from %s to %s with a notice and no trust change', async (from, to) => {
    const superAdmin = await createModerator(Role.SUPER_ADMIN)
    const { game, submitter } = await createSubmission({ status: from })

    const result = await callerFor(superAdmin).overrideStatus({
      gameId: game.id,
      newStatus: to,
      overrideNotes: 'Corrected',
    })

    const row = await gameRow(game.id)
    const notices = await reviewNotices(game.id)
    expect(result).toEqual({ status: to })
    expect(row).toMatchObject({ status: to, approvedBy: superAdmin.id })
    expect(notices).toHaveLength(1)
    expect(notices[0]).toMatchObject({ actorId: superAdmin.id, params: { status: to } })
    expect(await trustLogs(submitter?.id ?? '')).toEqual([])
    expect(gameStatsCache.get(GAME_STATS_CACHE_KEY)).toBeUndefined()
  })

  it.each([ApprovalStatus.APPROVED, ApprovalStatus.REJECTED])(
    'sends no notice when the override keeps the game %s',
    async (status) => {
      const superAdmin = await createModerator(Role.SUPER_ADMIN)
      const { game } = await createSubmission({ status })

      await callerFor(superAdmin).overrideStatus({ gameId: game.id, newStatus: status })

      expect(await reviewNotices(game.id)).toEqual([])
    },
  )

  it('sends no notice when a game goes back to pending', async () => {
    const superAdmin = await createModerator(Role.SUPER_ADMIN)
    const { game } = await createSubmission({ status: ApprovalStatus.APPROVED })

    await callerFor(superAdmin).overrideStatus({
      gameId: game.id,
      newStatus: ApprovalStatus.PENDING,
    })

    expect((await gameRow(game.id)).status).toBe(ApprovalStatus.PENDING)
    expect(await reviewNotices(game.id)).toEqual([])
  })

  it('sends no notice for a game nobody submitted', async () => {
    const superAdmin = await createModerator(Role.SUPER_ADMIN)
    const { game } = await createSubmission({ submitter: null })

    await callerFor(superAdmin).overrideStatus({
      gameId: game.id,
      newStatus: ApprovalStatus.APPROVED,
    })

    expect(await reviewNotices(game.id)).toEqual([])
  })

  it('reports an unknown game as not found', async () => {
    const superAdmin = await createModerator(Role.SUPER_ADMIN)

    await expect(
      callerFor(superAdmin).overrideStatus({
        gameId: crypto.randomUUID(),
        newStatus: ApprovalStatus.APPROVED,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it.each([
    [ApprovalStatus.APPROVED, ApprovalStatus.PENDING, true],
    [ApprovalStatus.APPROVED, ApprovalStatus.REJECTED, true],
    [ApprovalStatus.PENDING, ApprovalStatus.APPROVED, true],
    [ApprovalStatus.PENDING, ApprovalStatus.REJECTED, false],
  ])(
    'refreshes the sitemap and public pages on a move from %s to %s: %s',
    async (from, to, refreshed) => {
      const superAdmin = await createModerator(Role.SUPER_ADMIN)
      const { game } = await createSubmission({ status: from })

      await callerFor(superAdmin).overrideStatus({ gameId: game.id, newStatus: to })

      expect(vi.mocked(invalidateSitemap).mock.calls).toHaveLength(refreshed ? 1 : 0)
      expect(vi.mocked(revalidateByTag).mock.calls).toEqual(
        refreshed ? [['games'], [`game-${game.id}`], [`system-${game.systemId}`]] : [],
      )
    },
  )

  it('lets an admin with the approve permission change a status through updateStatus', async () => {
    const admin = await createModerator(Role.ADMIN)
    const { game, submitter } = await createSubmission({ status: ApprovalStatus.APPROVED })

    const result = await callerFor(admin).updateStatus({
      gameId: game.id,
      newStatus: ApprovalStatus.REJECTED,
      overrideNotes: 'Duplicate',
    })

    expect(result).toEqual({ status: ApprovalStatus.REJECTED })
    expect(await reviewNotices(game.id)).toHaveLength(1)
    expect(await trustLogs(submitter?.id ?? '')).toEqual([])
  })
})
