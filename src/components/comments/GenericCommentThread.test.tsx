import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import toast from '@/lib/toast'
import { Role } from '@orm'
import { type CommentWithReplies, GenericCommentThread } from './GenericCommentThread'
import type * as UI from '@/components/ui'

const CLERK_ID = 'user_clerk123'
const DATABASE_ID = '00000000-0000-4000-a000-000000000001'

const mocks = vi.hoisted(() => ({
  useUser: vi.fn<() => { user: { id: string } | null }>(),
}))
vi.mock('@clerk/nextjs', () => ({ useUser: mocks.useUser }))
vi.mock('@/lib/toast', () => ({ default: { error: vi.fn() } }))
vi.mock('@/components/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof UI>()),
  useConfirmDialog: () => async () => true,
}))

function comment(id: string, userId: string, overrides: Partial<CommentWithReplies> = {}) {
  return {
    id,
    content: `Text of ${id}`,
    createdAt: new Date('2026-12-01T10:00:00Z'),
    updatedAt: new Date('2026-12-01T10:00:00Z'),
    isEdited: false,
    deletedAt: null,
    score: 3,
    userVote: null,
    user: { id: userId, name: `Author of ${id}`, profileImage: null },
    replies: [],
    ...overrides,
  }
}

function renderThread(
  comments: CommentWithReplies[],
  viewer: { id: string; role: Role } | null,
  onDelete = vi.fn<(commentId: string) => Promise<void>>(),
) {
  const onVote = vi.fn<(commentId: string, isUpvote: boolean) => Promise<void>>()
  render(
    <GenericCommentThread
      sortOptions={[{ value: 'newest', label: 'Newest' }]}
      sortBy="newest"
      onSortChange={vi.fn()}
      comments={comments}
      totalCount={comments.length}
      isLoading={false}
      userRole={viewer?.role}
      currentUserId={viewer?.id}
      onRefresh={vi.fn()}
      onVote={onVote}
      onDelete={onDelete}
      renderForm={() => null}
    />,
  )
  return { onVote }
}

function card(id: string) {
  const element = document.getElementById(`comment-${id}`)
  if (!element) throw new Error(`No comment ${id}`)
  return within(element)
}

describe('GenericCommentThread', () => {
  beforeEach(() => {
    mocks.useUser.mockReturnValue({ user: { id: CLERK_ID } })
  })

  it('lets authors edit and delete their own comments only', () => {
    renderThread([comment('mine', DATABASE_ID), comment('theirs', 'someone-else')], {
      id: DATABASE_ID,
      role: Role.USER,
    })

    expect(card('mine').getByRole('button', { name: 'Edit comment' })).toBeInTheDocument()
    expect(card('mine').getByRole('button', { name: 'Delete comment' })).toBeInTheDocument()
    expect(card('theirs').queryByRole('button', { name: 'Edit comment' })).not.toBeInTheDocument()
    expect(card('theirs').queryByRole('button', { name: 'Delete comment' })).not.toBeInTheDocument()
  })

  it('votes when signed in', async () => {
    const { onVote } = renderThread([comment('theirs', 'someone-else', { userVote: true })], {
      id: DATABASE_ID,
      role: Role.USER,
    })

    expect(screen.getByRole('button', { name: 'Upvote comment', pressed: true })).toBeEnabled()
    await userEvent.click(screen.getByRole('button', { name: 'Downvote comment' }))

    expect(onVote).toHaveBeenCalledWith('theirs', false)
  })

  it('says so when a comment could not be deleted', async () => {
    const onDelete = vi.fn().mockRejectedValue(new Error('You are offline'))
    renderThread([comment('mine', DATABASE_ID)], { id: DATABASE_ID, role: Role.USER }, onDelete)

    await userEvent.click(screen.getByRole('button', { name: 'Delete comment' }))

    expect(onDelete).toHaveBeenCalledWith('mine')
    expect(toast.error).toHaveBeenCalledWith('Failed to delete comment: You are offline')
  })

  it('shows signed-out visitors the score without working buttons', () => {
    mocks.useUser.mockReturnValue({ user: null })
    renderThread([comment('theirs', 'someone-else')], null)

    expect(card('theirs').getByText('3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Upvote comment' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Downvote comment' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Edit comment' })).not.toBeInTheDocument()
  })

  it('can show the replies of a deleted comment that start out hidden', async () => {
    renderThread(
      [
        comment('gone', 'someone-else', {
          deletedAt: new Date('2026-12-02'),
          replies: ['one', 'two', 'three', 'four'].map((id) => comment(id, 'someone-else')),
        }),
      ],
      { id: DATABASE_ID, role: Role.USER },
    )

    expect(screen.queryByText('Text of four')).not.toBeInTheDocument()
    expect(card('gone').queryByRole('button', { name: 'Reply' })).not.toBeInTheDocument()
    await userEvent.click(card('gone').getByRole('button', { name: 'Show 4 replies' }))
    expect(screen.getByText('Text of four')).toBeInTheDocument()
  })

  it('keeps the replies of a deleted comment visible', () => {
    renderThread(
      [
        comment('deleted', 'someone-else', {
          content: '',
          deletedAt: new Date('2026-12-02T10:00:00Z'),
          replies: [comment('reply', 'another')],
        }),
      ],
      { id: DATABASE_ID, role: Role.USER },
    )

    expect(card('deleted').getByText('This comment has been deleted.')).toBeInTheDocument()
    expect(card('reply').getByText('Text of reply')).toBeInTheDocument()
  })
})
