import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import toast from '@/lib/toast'
import { Role } from '@orm'
import { CommentThread } from './CommentThread'
import { type CommentWithReplies } from './types'
import type * as UI from '@/components/ui'

const CLERK_ID = 'user_clerk123'
const DATABASE_ID = '00000000-0000-4000-a000-000000000001'

const mocks = vi.hoisted(() => ({
  useUser: vi.fn<() => { user: { id: string } | null }>(),
  confirm: vi.fn<(options: { description?: string }) => Promise<boolean>>(),
}))
vi.mock('@clerk/nextjs', () => ({ useUser: mocks.useUser }))
vi.mock('@/lib/toast', () => ({ default: { error: vi.fn() } }))
vi.mock('@/components/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof UI>()),
  useConfirmDialog: () => mocks.confirm,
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
  const onBlockUser = vi.fn()
  const onVote = vi.fn<(commentId: string, isUpvote: boolean) => Promise<void>>()
  render(
    <CommentThread
      sortOptions={[{ value: 'newest', label: 'Newest' }]}
      sortBy="newest"
      onSortChange={vi.fn()}
      comments={comments}
      totalCount={comments.length}
      isLoading={false}
      hasMore={false}
      isLoadingMore={false}
      hasMoreFailed={false}
      onLoadMore={vi.fn()}
      pinnedComment={null}
      viewerRole={viewer?.role}
      viewerId={viewer?.id}
      onBlockUser={onBlockUser}
      onRefresh={vi.fn()}
      onVote={onVote}
      onDelete={onDelete}
      renderForm={(form) => (
        <>
          {form.editingComment && <textarea aria-label="Edit comment" />}
          {form.onCancel && <button onClick={form.onCancel}>Cancel</button>}
        </>
      )}
    />,
  )
  return { onVote, onBlockUser }
}

function replies(count: number) {
  return Array.from({ length: count }, (_, index) => comment(`reply-${index + 1}`, 'someone'))
}

function card(id: string) {
  const element = document.getElementById(`comment-${id}`)
  if (!element) throw new Error(`No comment ${id}`)
  return within(element)
}

describe('CommentThread', () => {
  beforeEach(() => {
    mocks.confirm.mockResolvedValue(true)
    mocks.useUser.mockReturnValue({ user: { id: CLERK_ID } })
  })

  it('lets authors edit and delete their own comments, and block the authors of others', async () => {
    const user = userEvent.setup()
    const { onBlockUser } = renderThread(
      [comment('mine', DATABASE_ID), comment('theirs', 'someone-else')],
      { id: DATABASE_ID, role: Role.USER },
    )

    await user.click(card('mine').getByRole('button', { name: 'Comment actions' }))
    expect(screen.getByRole('button', { name: 'Edit comment' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete comment' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Block/ })).not.toBeInTheDocument()
    await user.keyboard('{Escape}')

    await user.click(card('theirs').getByRole('button', { name: 'Comment actions' }))
    expect(screen.queryByRole('button', { name: 'Edit comment' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete comment' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Block Author of theirs' }))
    expect(onBlockUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'someone-else' }))
  })

  it('keeps the replies of a comment visible while it is edited', async () => {
    renderThread([comment('mine', DATABASE_ID, { replies: [comment('reply', 'someone-else')] })], {
      id: DATABASE_ID,
      role: Role.USER,
    })

    await userEvent.click(card('mine').getByRole('button', { name: 'Comment actions' }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit comment' }))

    expect(screen.getByRole('textbox', { name: 'Edit comment' })).toBeInTheDocument()
    expect(screen.queryByText('Text of mine')).not.toBeInTheDocument()
    expect(screen.getByText('Text of reply')).toBeInTheDocument()
  })

  it('gives the focus back when a reply or an edit is cancelled', async () => {
    const user = userEvent.setup()
    renderThread([comment('mine', DATABASE_ID)], { id: DATABASE_ID, role: Role.USER })
    const reply = card('mine').getByRole('button', { name: 'Reply' })

    await user.click(reply)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(reply).toHaveFocus()

    await user.click(card('mine').getByRole('button', { name: 'Comment actions' }))
    await user.click(screen.getByRole('button', { name: 'Edit comment' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(card('mine').getByText('Text of mine').closest('[tabindex="-1"]')).toHaveFocus()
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

    await userEvent.click(screen.getByRole('button', { name: 'Comment actions' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete comment' }))

    expect(onDelete).toHaveBeenCalledWith('mine')
    expect(toast.error).toHaveBeenCalledWith('Failed to delete comment: You are offline')
  })

  it.each([
    { replies: [], description: 'You cannot undo this.' },
    {
      replies: [comment('reply', 'someone-else')],
      description: 'Replies are kept, and the comment is shown as deleted.',
    },
  ])('tells what deleting does: $description', async ({ replies, description }) => {
    renderThread([comment('mine', DATABASE_ID, { replies })], {
      id: DATABASE_ID,
      role: Role.USER,
    })

    await userEvent.click(card('mine').getByRole('button', { name: 'Comment actions' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete comment' }))

    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ description }))
  })

  it('shows signed-out visitors the score without working buttons', () => {
    mocks.useUser.mockReturnValue({ user: null })
    renderThread([comment('theirs', 'someone-else')], null)

    expect(card('theirs').getByText('3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Upvote comment' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Downvote comment' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Comment actions' })).not.toBeInTheDocument()
  })

  it('shows three replies of a comment and the others on request', async () => {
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
    await userEvent.click(screen.getByRole('button', { name: 'Show 1 more reply' }))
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

    expect(card('deleted').getByText(/^Deleted comment,/)).toBeInTheDocument()
    expect(card('reply').getByText('Text of reply')).toBeInTheDocument()
  })

  it('hides the opened replies again', async () => {
    renderThread([comment('first', 'someone', { replies: replies(5) })], null)

    await userEvent.click(screen.getByRole('button', { name: 'Show 2 more replies' }))
    expect(screen.getByText('Text of reply-5')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Show fewer replies' }))
    expect(screen.queryByText('Text of reply-5')).toBeNull()
  })

  it('opens and scrolls to the reply in the address', () => {
    window.location.hash = '#comment-reply-5'
    const scrolled: string[] = []
    Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
      scrolled.push(this.id)
    })

    renderThread([comment('first', 'someone', { replies: replies(5) })], null)

    expect(screen.getByText('Text of reply-5')).toBeVisible()
    expect(scrolled).toEqual(['comment-reply-5'])
    window.location.hash = ''
  })
})
