import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { RelationshipStatus, RelationshipType, Role } from '@orm'
import { UserBlockRepository } from './user-block.repository'

const mocks = vi.hoisted(() => {
  const client = {
    userBlock: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
      count: vi.fn(),
    },
    userRelationship: { deleteMany: vi.fn(), upsert: vi.fn() },
    userFollow: { deleteMany: vi.fn() },
    $transaction: vi.fn(),
  }
  return client
})
vi.mock('@/server/db', () => ({ prisma: mocks }))

beforeEach(() => {
  vi.resetAllMocks()
  mocks.$transaction.mockImplementation((operation: (tx: typeof mocks) => Promise<unknown>) =>
    operation(mocks),
  )
  mocks.userBlock.upsert.mockResolvedValue({ id: 'block-1' })
})

describe('UserBlockRepository.block', () => {
  it('ends follows and friend relationships both ways and records the block and its legacy copy in one transaction', async () => {
    await new UserBlockRepository(prisma).block('me', 'target')

    expect(mocks.$transaction).toHaveBeenCalledTimes(1)
    expect(mocks.userRelationship.deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { senderId: 'me', receiverId: 'target' },
          { senderId: 'target', receiverId: 'me' },
        ],
        status: {
          in: [
            RelationshipStatus.PENDING,
            RelationshipStatus.ACCEPTED,
            RelationshipStatus.DECLINED,
          ],
        },
      },
    })
    expect(mocks.userRelationship.upsert).toHaveBeenCalledWith({
      where: {
        senderId_receiverId_type: {
          senderId: 'me',
          receiverId: 'target',
          type: RelationshipType.FRIEND,
        },
      },
      create: {
        senderId: 'me',
        receiverId: 'target',
        type: RelationshipType.FRIEND,
        status: RelationshipStatus.BLOCKED,
      },
      update: { status: RelationshipStatus.BLOCKED },
    })
    expect(mocks.userFollow.deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { followerId: 'me', followingId: 'target' },
          { followerId: 'target', followingId: 'me' },
        ],
      },
    })
    expect(mocks.userBlock.upsert).toHaveBeenCalledWith({
      where: { blockerId_blockedId: { blockerId: 'me', blockedId: 'target' } },
      create: { blockerId: 'me', blockedId: 'target' },
      update: {},
      select: { id: true },
    })
  })

  it('does not record the block when clearing follows fails', async () => {
    mocks.userFollow.deleteMany.mockRejectedValueOnce(new Error('connection lost'))

    await expect(new UserBlockRepository(prisma).block('me', 'target')).rejects.toThrow(
      'Database error during user block',
    )
    expect(mocks.userBlock.upsert).not.toHaveBeenCalled()
  })
})

describe('UserBlockRepository.unblock', () => {
  it('removes the block and the legacy BLOCKED relationship in one transaction', async () => {
    await new UserBlockRepository(prisma).unblock('me', 'target')

    expect(mocks.$transaction).toHaveBeenCalledTimes(1)
    expect(mocks.userRelationship.deleteMany).toHaveBeenCalledWith({
      where: { senderId: 'me', receiverId: 'target', status: RelationshipStatus.BLOCKED },
    })
    expect(mocks.userBlock.deleteMany).toHaveBeenCalledWith({
      where: { blockerId: 'me', blockedId: 'target' },
    })
  })
})

describe('UserBlockRepository.listBlocked', () => {
  it('pages blocks newest first with the id as a stable tie-breaker', async () => {
    const createdAt = new Date('2026-01-01T00:00:00Z')
    const blocked = { id: 'a', name: 'A', profileImage: null, role: Role.USER, trustScore: 0 }
    mocks.userBlock.findMany.mockResolvedValueOnce([{ id: 'block-1', createdAt, blocked }])
    mocks.userBlock.count.mockResolvedValueOnce(21)

    const result = await new UserBlockRepository(prisma).listBlocked('me', { page: 2, limit: 20 })

    expect(mocks.userBlock.findMany).toHaveBeenCalledWith({
      where: { blockerId: 'me' },
      select: {
        id: true,
        createdAt: true,
        blocked: {
          select: { id: true, name: true, profileImage: true, role: true, trustScore: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: 20,
      take: 20,
    })
    expect(result.items).toEqual([{ id: 'block-1', createdAt, receiver: blocked }])
    expect(result.pagination).toMatchObject({ total: 21, page: 2, pages: 2 })
  })
})

describe('UserBlockRepository reads', () => {
  const staffRoles = [Role.MODERATOR, Role.ADMIN, Role.SUPER_ADMIN]
  const notStaff = { role: { notIn: staffRoles } }

  it('hides users the viewer blocked and users who blocked a non-staff viewer, once each', async () => {
    mocks.userBlock.findMany.mockResolvedValueOnce([
      { blockerId: 'me', blockedId: 'a' },
      { blockerId: 'b', blockedId: 'me' },
      { blockerId: 'a', blockedId: 'me' },
    ])

    await expect(new UserBlockRepository(prisma).hiddenUserIds('me')).resolves.toEqual(['a', 'b'])
    expect(mocks.userBlock.findMany).toHaveBeenCalledWith({
      where: { OR: [{ blockerId: 'me' }, { blockedId: 'me', blocked: notStaff }] },
      select: { blockerId: true, blockedId: true },
    })
  })

  it('reports which side created the block, ignoring blocks placed on staff', async () => {
    mocks.userBlock.findMany.mockResolvedValueOnce([{ blockerId: 'target', blockedId: 'me' }])

    await expect(new UserBlockRepository(prisma).relation('me', 'target')).resolves.toEqual({
      viewerBlockedTarget: false,
      targetBlockedViewer: true,
    })
    expect(mocks.userBlock.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { blockerId: 'me', blockedId: 'target' },
          { blockerId: 'target', blockedId: 'me', blocked: notStaff },
        ],
      },
      select: { blockerId: true, blockedId: true },
    })
  })

  it('lets staff open a report whose author they blocked', async () => {
    mocks.userBlock.findMany.mockResolvedValueOnce([])

    await new UserBlockRepository(prisma).reportRelation('me', 'author')

    expect(mocks.userBlock.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { blocker: notStaff, blockerId: 'me', blockedId: 'author' },
          { blockerId: 'author', blockedId: 'me', blocked: notStaff },
        ],
      },
      select: { blockerId: true, blockedId: true },
    })
  })

  it('finds the users who do not see a user, leaving out staff that user blocked', async () => {
    mocks.userBlock.findMany.mockResolvedValueOnce([
      { blockerId: 'me', blockedId: 'a' },
      { blockerId: 'b', blockedId: 'me' },
    ])

    await expect(new UserBlockRepository(prisma).viewersHiding('me')).resolves.toEqual(['a', 'b'])
    expect(mocks.userBlock.findMany).toHaveBeenCalledWith({
      where: { OR: [{ blockedId: 'me' }, { blockerId: 'me', blocked: notStaff }] },
      select: { blockerId: true, blockedId: true },
    })
  })

  it('skips the lookup when there is nobody to check against', async () => {
    await expect(new UserBlockRepository(prisma).existsBetween('me', [])).resolves.toBe(false)
    expect(mocks.userBlock.findFirst).not.toHaveBeenCalled()
  })
})
