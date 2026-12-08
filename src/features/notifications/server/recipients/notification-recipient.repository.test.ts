import { describe, expect, it, vi } from 'vitest'
import { NotificationType, type PrismaClient } from '@orm/client'
import { insertNotifications } from '@orm/sql'
import {
  isBulkAudience,
  type NotificationDraft,
  NotificationRecipientRepository,
} from './notification-recipient.repository'

const draft: NotificationDraft = {
  eventId: 'event-1',
  audience: { kind: 'all' },
  type: NotificationType.FEATURE_ANNOUNCEMENT,
  groupKey: null,
  params: { kind: 'release', versionName: '1.2.0' },
  actorId: null,
  applyBanFilter: true,
  applyBlockFilter: false,
  skipBannedActor: false,
  mutedListingId: null,
  mutedPcListingId: null,
}

function chunk(count: number, candidateCount: number, lastCandidateId: string | null) {
  return [{ count, candidateCount, lastCandidateId }]
}

describe('NotificationRecipientRepository.insert', () => {
  it('also checks the preference saved under the legacy alias of the type', async () => {
    vi.mocked(insertNotifications).mockClear()
    const queryRawTyped = vi.fn().mockResolvedValue(chunk(1, 1, 'author-1'))
    const prisma = { $queryRawTyped: queryRawTyped } as unknown as PrismaClient

    await new NotificationRecipientRepository(prisma).insert(
      {
        ...draft,
        audience: { kind: 'users', userIds: ['author-1'] },
        type: NotificationType.LISTING_COMMENT,
      },
      1,
    )

    expect(vi.mocked(insertNotifications).mock.calls[0]?.[19]).toBe(
      NotificationType.COMMENT_ON_LISTING,
    )
  })
})

describe('NotificationRecipientRepository.insertInChunks', () => {
  it('walks the audience by user id until a chunk comes back short', async () => {
    const queryRawTyped = vi
      .fn()
      .mockResolvedValueOnce(chunk(2, 2, 'user-b'))
      .mockResolvedValueOnce(chunk(1, 2, 'user-d'))
      .mockResolvedValueOnce(chunk(1, 1, 'user-e'))
    const prisma = { $queryRawTyped: queryRawTyped } as unknown as PrismaClient
    const beforeChunk = vi.fn().mockResolvedValue(undefined)

    const total = await new NotificationRecipientRepository(prisma).insertInChunks(
      draft,
      3,
      2,
      beforeChunk,
    )

    expect(total).toBe(4)
    expect(beforeChunk).toHaveBeenCalledTimes(3)
    expect(vi.mocked(insertNotifications).mock.calls.map((call) => call.slice(14))).toEqual([
      [null, 2, false, 3, true, null],
      ['user-b', 2, false, 3, true, null],
      ['user-d', 2, false, 3, true, null],
    ])
  })

  it('stops before the next chunk when beforeChunk throws', async () => {
    const queryRawTyped = vi.fn().mockResolvedValue(chunk(2, 2, 'user-b'))
    const prisma = { $queryRawTyped: queryRawTyped } as unknown as PrismaClient
    const beforeChunk = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('Lost the claim'))

    await expect(
      new NotificationRecipientRepository(prisma).insertInChunks(draft, 3, 2, beforeChunk),
    ).rejects.toThrow('Lost the claim')
    expect(queryRawTyped).toHaveBeenCalledTimes(1)
  })
})

describe('isBulkAudience', () => {
  it.each([
    [{ kind: 'users', userIds: ['user-a'] }, false],
    [{ kind: 'staff' }, false],
    [{ kind: 'game_followers', targetId: 'game-1' }, true],
    [{ kind: 'device', targetId: 'device-1' }, true],
    [{ kind: 'soc', targetId: 'soc-1' }, true],
    [{ kind: 'entitled' }, true],
    [{ kind: 'all' }, true],
  ] as const)('%o is bulk: %s', (audience, bulk) => {
    expect(isBulkAudience(audience)).toBe(bulk)
  })
})
