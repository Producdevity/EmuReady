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
      [null, 2, false, 3, true],
      ['user-b', 2, false, 3, true],
      ['user-d', 2, false, 3, true],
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

describe('NotificationRecipientRepository.insert', () => {
  it('passes the banned-actor filter to the query', async () => {
    const queryRawTyped = vi.fn().mockResolvedValue(chunk(1, 1, 'user-a'))
    const prisma = { $queryRawTyped: queryRawTyped } as unknown as PrismaClient

    await new NotificationRecipientRepository(prisma).insert(
      {
        ...draft,
        audience: { kind: 'users', userIds: ['user-a'] },
        actorId: 'voter-1',
        skipBannedActor: true,
      },
      2,
    )

    const call = vi.mocked(insertNotifications).mock.calls.at(-1)
    expect(call?.[16]).toBe(true)
    // The claim fence: the attempt count of the worker's claim.
    expect(call?.[17]).toBe(2)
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
