import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Role } from '@orm/client'

vi.unmock('@/server/api/mobileContext')

vi.mock('@/schemas/apiAccess', () => ({
  GetApiKeyUsageSchema: {},
  CreateApiKeySchema: {},
  UpdateApiKeySchema: {},
  RevokeApiKeySchema: {},
  ListApiKeysSchema: {},
}))

vi.mock('@/server/repositories/api-keys.repository', () => ({
  ApiKeysRepository: vi.fn().mockImplementation(function MockApiKeysRepository() {
    return {}
  }),
}))

const comments = vi.hoisted(() => ({ createPc: vi.fn(), editPc: vi.fn(), deletePc: vi.fn() }))
vi.mock('@/server/services/report-comment.service', () => ({
  ReportCommentService: class {
    createPc = comments.createPc
    editPc = comments.editPc
    deletePc = comments.deletePc
  },
}))

vi.mock('@/server/db', () => ({ prisma: {} }))

const { prisma } = await import('@/server/db')
const { mobilePcListingsRouter } = await import('./pcListings')

const USER_ID = '00000000-0000-4000-a000-000000000001'
const PC_LISTING_ID = '00000000-0000-4000-a000-000000000010'
const COMMENT_ID = '00000000-0000-4000-a000-000000000020'

function createCaller() {
  return mobilePcListingsRouter.createCaller({
    session: {
      user: {
        id: USER_ID,
        email: 'test@test.com',
        name: 'Test User',
        role: Role.USER,
        permissions: [],
        showNsfw: false,
      },
    },
    viewerId: USER_ID,
    prisma,
    headers: new Headers(),
    apiKey: null,
  })
}

function commentRecord(content: string) {
  return {
    id: COMMENT_ID,
    content,
    userId: USER_ID,
    pcListingId: PC_LISTING_ID,
    parentId: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    deletedAt: null,
    isEdited: false,
    score: 0,
    user: { id: USER_ID, name: 'Test User', profileImage: null, role: Role.USER },
  }
}

describe('mobile PC Report comment changes', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the created comment in the thread comment shape', async () => {
    const comment = commentRecord('Runs well with these settings')
    comments.createPc.mockResolvedValue(comment)

    const result = await createCaller().createComment({
      pcListingId: PC_LISTING_ID,
      content: 'Runs well with these settings',
    })

    const { userId: _userId, ...response } = comment
    expect(result).toEqual(response)
    expect(comments.createPc).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ reportId: PC_LISTING_ID, userId: USER_ID, challengeMode: 'block' }),
    )
  })

  it('returns the edited comment', async () => {
    comments.editPc.mockResolvedValue({ ...commentRecord('Runs at 60 FPS'), isEdited: true })

    const result = await createCaller().updateComment({
      commentId: COMMENT_ID,
      content: 'Runs at 60 FPS',
    })

    expect(result).toMatchObject({ id: COMMENT_ID, content: 'Runs at 60 FPS', isEdited: true })
  })

  it('returns the id of the deleted comment', async () => {
    comments.deletePc.mockResolvedValue({ id: COMMENT_ID })

    await expect(createCaller().deleteComment({ commentId: COMMENT_ID })).resolves.toEqual({
      id: COMMENT_ID,
    })
  })
})
