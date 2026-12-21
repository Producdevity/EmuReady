import { afterAll, describe, expect, it } from 'vitest'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { type User } from '@orm'
import { Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('user-blocks')
const { db } = fixtures
const blocks = new UserBlockRepository(db)

afterAll(fixtures.cleanup)

async function blocked(blocker: User, target: User) {
  await blocks.block(blocker.id, target.id)
}

describe('blocking', () => {
  it('ends follows and friend relationships both ways', async () => {
    const [viewer, target, friend] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    await db.userFollow.createMany({
      data: [
        { followerId: viewer.id, followingId: target.id },
        { followerId: target.id, followingId: viewer.id },
        { followerId: viewer.id, followingId: friend.id },
      ],
    })
    await db.userRelationship.createMany({
      data: [
        { senderId: target.id, receiverId: viewer.id },
        { senderId: friend.id, receiverId: viewer.id },
      ],
    })

    await blocked(viewer, target)
    await blocked(viewer, target)

    expect(
      await db.userFollow.findMany({
        where: { OR: [{ followerId: viewer.id }, { followingId: viewer.id }] },
        select: { followingId: true },
      }),
    ).toEqual([{ followingId: friend.id }])
    expect(
      await db.userRelationship.findMany({
        where: { receiverId: viewer.id },
        select: { senderId: true },
      }),
    ).toEqual([{ senderId: friend.id }])
    expect(await db.userBlock.count({ where: { blockerId: viewer.id } })).toBe(1)
  })

  it('removes only the viewer’s own block when undone', async () => {
    const [viewer, target] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    await blocked(viewer, target)
    await blocked(target, viewer)

    await blocks.unblock(viewer.id, target.id)

    expect(await blocks.relation(viewer.id, target.id)).toEqual({
      viewerBlockedTarget: false,
      targetBlockedViewer: true,
    })
  })

  it('refuses to block a user who does not exist', async () => {
    const viewer = await fixtures.createUser()

    await expect(
      blocks.block(viewer.id, '00000000-0000-4000-8000-00000000dead'),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})

describe('what a block hides', () => {
  it('hides both sides from each other', async () => {
    const [viewer, both, blocker] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    await blocked(viewer, both)
    await blocked(both, viewer)
    await blocked(blocker, viewer)

    const hidden = await blocks.hiddenUserIds(viewer.id)

    expect(hidden.toSorted()).toEqual([both.id, blocker.id].toSorted())
  })

  it.each([Role.MODERATOR, Role.ADMIN, Role.SUPER_ADMIN])(
    'ignores a block placed on a %s',
    async (role) => {
      const [staff, author] = await Promise.all([
        fixtures.createUser({ role }),
        fixtures.createUser(),
      ])
      await blocked(author, staff)

      expect(await blocks.hiddenUserIds(staff.id)).toEqual([])
      expect(await blocks.relation(staff.id, author.id)).toEqual({
        viewerBlockedTarget: false,
        targetBlockedViewer: false,
      })
    },
  )

  it('lets staff, but not members, open a report whose author they blocked', async () => {
    const [staff, member, author] = await Promise.all([
      fixtures.createUser({ role: Role.MODERATOR }),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    await blocked(staff, author)
    await blocked(member, author)

    expect(await blocks.relation(staff.id, author.id)).toMatchObject({ viewerBlockedTarget: true })
    expect(await blocks.reportRelation(staff.id, author.id)).toMatchObject({
      viewerBlockedTarget: false,
    })
    expect(await blocks.reportRelation(member.id, author.id)).toMatchObject({
      viewerBlockedTarget: true,
    })
  })

  it('finds a block between a user and any of several others', async () => {
    const [viewer, stranger, blocker] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    await blocked(blocker, viewer)

    expect(await blocks.existsBetween(viewer.id, [stranger.id, blocker.id])).toBe(true)
    expect(await blocks.existsBetween(viewer.id, [stranger.id])).toBe(false)
    expect(await blocks.existsBetween(viewer.id, [])).toBe(false)
  })
})

describe('the list of blocked users', () => {
  it('pages through blocks of the same moment without repeating or skipping one', async () => {
    const [viewer, ...targets] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    const createdAt = new Date('2026-01-01T00:00:00Z')
    await db.userBlock.createMany({
      data: targets.map((target) => ({
        blockerId: viewer.id,
        blockedId: target.id,
        createdAt,
      })),
    })

    const pages = await Promise.all(
      [1, 2, 3].map((page) => blocks.listBlocked(viewer.id, { page, limit: 1 })),
    )

    expect(pages.flatMap((page) => page.items.map((item) => item.receiver.id)).toSorted()).toEqual(
      targets.map((target) => target.id).toSorted(),
    )
    expect(pages[1]?.pagination).toMatchObject({ total: 3, page: 2, pages: 3 })
  })
})
