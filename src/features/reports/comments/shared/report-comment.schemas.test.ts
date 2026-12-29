import { describe, expect, it } from 'vitest'
import { Role } from '@orm'
import {
  HandheldFlatCommentThreadSchema,
  PcFlatCommentThreadSchema,
} from './report-comment.schemas'

const reportId = '0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e'

const fields = {
  id: '4f1c2b0e-8a8f-4c55-9a3e-1b2c3d4e5f60',
  content: 'Runs fine',
  parentId: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-01T00:00:00Z'),
  isEdited: false,
  deletedAt: null,
  score: 2,
  userVote: null,
  user: {
    id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
    name: 'mod',
    profileImage: null,
    role: Role.MODERATOR,
  },
}

describe.each([
  {
    kind: 'handheld',
    schema: HandheldFlatCommentThreadSchema,
    comment: { ...fields, listingId: reportId },
  },
  { kind: 'pc', schema: PcFlatCommentThreadSchema, comment: { ...fields, pcListingId: reportId } },
])('$kind comment thread', ({ schema, comment }) => {
  it('keeps the author role that installed app builds show as a badge', () => {
    const thread = schema.parse({
      comments: [comment],
      _count: { comments: 1 },
      pinnedComment: {
        comment,
        isReply: false,
        parentId: null,
        pinnedBy: { id: comment.user.id, name: 'mod' },
        pinnedAt: new Date('2026-12-02T00:00:00Z'),
      },
    })

    expect(thread.comments[0]?.user.role).toBe(Role.MODERATOR)
    expect(thread.pinnedComment?.comment.user.role).toBe(Role.MODERATOR)
  })
})
