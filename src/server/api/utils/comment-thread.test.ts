import { describe, expect, it } from 'vitest'
import { buildCommentThread, flatCommentThread } from './comment-thread'

const NO_PIN = { pinnedCommentId: null, pinnedAt: null, pinnedByUser: null }

function comment(
  id: string,
  minute: number,
  overrides: { parentId?: string; score?: number; deleted?: boolean } = {},
) {
  return {
    id,
    parentId: overrides.parentId ?? null,
    createdAt: new Date(2026, 11, 1, 10, minute),
    deletedAt: overrides.deleted ? new Date(2026, 11, 2) : null,
    score: overrides.score ?? 0,
  }
}

function ids(comments: { id: string }[]) {
  return comments.map((item) => item.id)
}

describe('buildCommentThread', () => {
  it('nests replies under their comment, oldest reply first', () => {
    const { comments } = buildCommentThread(
      [
        comment('root', 1),
        comment('late', 9, { parentId: 'root' }),
        comment('early', 2, { parentId: 'root' }),
        comment('nested', 3, { parentId: 'early' }),
      ],
      { sortBy: 'newest', pin: NO_PIN },
    )

    expect(ids(comments)).toEqual(['root'])
    expect(ids(comments[0]?.replies ?? [])).toEqual(['early', 'late'])
    expect(ids(comments[0]?.replies[0]?.replies ?? [])).toEqual(['nested'])
    expect(comments[0]?.replyCount).toBe(2)
  })

  it.each([
    ['newest', ['c', 'b', 'a']],
    ['oldest', ['a', 'b', 'c']],
    ['popular', ['b', 'c', 'a']],
    ['score', ['b', 'c', 'a']],
  ] as const)('sorts top-level comments by %s', (sortBy, expected) => {
    const rows = [
      comment('a', 1, { score: -1 }),
      comment('b', 2, { score: 5 }),
      comment('c', 3, { score: 2 }),
    ]

    expect(ids(buildCommentThread(rows, { sortBy, pin: NO_PIN }).comments)).toEqual(expected)
  })

  it('keeps a deleted comment only while it has replies to show', () => {
    const { comments } = buildCommentThread(
      [
        comment('parent', 1, { deleted: true }),
        comment('reply', 2, { parentId: 'parent' }),
        comment('alone', 3, { deleted: true }),
        comment('emptied', 4, { deleted: true }),
        comment('gone', 5, { parentId: 'emptied', deleted: true }),
      ],
      { sortBy: 'oldest', pin: NO_PIN },
    )

    expect(ids(comments)).toEqual(['parent'])
    expect(ids(comments[0]?.replies ?? [])).toEqual(['reply'])
  })

  it('moves a pinned comment out of the list and leaves a pinned reply in place', () => {
    const rows = [comment('a', 1), comment('b', 2), comment('reply', 3, { parentId: 'a' })]
    const pin = (pinnedCommentId: string) => ({
      pinnedCommentId,
      pinnedAt: new Date(2026, 11, 3),
      pinnedByUser: { id: 'moderator' },
    })

    const pinnedRoot = buildCommentThread(rows, { sortBy: 'oldest', pin: pin('b') })
    expect(ids(pinnedRoot.comments)).toEqual(['a'])
    expect(pinnedRoot.pinnedComment).toMatchObject({
      comment: { id: 'b' },
      isReply: false,
      parentId: null,
      pinnedBy: { id: 'moderator' },
    })

    const pinnedReply = buildCommentThread(rows, { sortBy: 'oldest', pin: pin('reply') })
    expect(ids(pinnedReply.comments)).toEqual(['a', 'b'])
    expect(pinnedReply.pinnedComment).toMatchObject({
      comment: { id: 'reply' },
      isReply: true,
      parentId: 'a',
    })
  })

  it('shows no pin when the pinned comment is hidden from the viewer', () => {
    const thread = buildCommentThread([comment('a', 1)], {
      sortBy: 'newest',
      pin: { ...NO_PIN, pinnedCommentId: 'hidden' },
    })

    expect(thread.pinnedComment).toBeNull()
    expect(ids(thread.comments)).toEqual(['a'])
  })
})

describe('flatCommentThread', () => {
  it('lists comments oldest first, with a deleted one only while it has replies to show', () => {
    const comments = flatCommentThread([
      comment('reply', 5, { parentId: 'deleted' }),
      comment('gone', 4, { deleted: true }),
      comment('root', 3),
      comment('deleted', 1, { deleted: true }),
    ])

    expect(ids(comments)).toEqual(['deleted', 'root', 'reply'])
  })
})
