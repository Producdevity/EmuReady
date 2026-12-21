import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { CHAR_LIMITS } from '@/data/constants'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import { ReportCommentThread } from './ReportCommentThread'
import type { ReactNode } from 'react'

vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: { id: 'clerk-user' } }),
  SignInButton: (props: { children: ReactNode }) => props.children,
}))
vi.mock('@/features/human-verification/client', () => ({
  useSubmitWithHumanVerification:
    () => (callback: (token: string | undefined) => Promise<unknown>) =>
      callback(undefined),
}))
vi.mock('@/lib/dynamic-imports', async () => ({
  MarkdownEditor: (await import('@/components/ui/form/MarkdownEditor')).MarkdownEditor,
}))

const reportId = '00000000-0000-4000-a000-000000000001'
const viewer = { id: '00000000-0000-4000-a000-000000000002', role: Role.USER }

function comment(index: number) {
  return {
    id: `00000000-0000-4000-b000-${String(index).padStart(12, '0')}`,
    content: `Comment number ${index}`,
    createdAt: new Date('2026-12-01T10:00:00Z'),
    updatedAt: new Date('2026-12-01T10:00:00Z'),
    isEdited: false,
    deletedAt: null,
    score: 0,
    userVote: null,
    user: { id: `author-${index}`, name: `Author ${index}`, profileImage: null, role: Role.USER },
    replies: [],
    replyCount: 0,
  }
}

const stored = Array.from({ length: 25 }, (_, index) => comment(index + 1))

interface ThreadInput {
  sortBy: string
  limit: number
  offset: number
}

function threadPage(input: ThreadInput) {
  const ordered = input.sortBy === 'oldest' ? [...stored].reverse() : stored
  const end = input.offset + input.limit
  return {
    comments: ordered.slice(input.offset, end),
    pinnedComment: null,
    total: ordered.length,
    hasMore: end < ordered.length,
  }
}

const kinds = [
  {
    reportType: 'handheld' as const,
    threadPath: 'listings.getSortedComments',
    createPath: 'listings.createComment',
    reportKey: 'listingId',
  },
  {
    reportType: 'pc' as const,
    threadPath: 'pcListings.getComments',
    createPath: 'pcListings.createComment',
    reportKey: 'pcListingId',
  },
]

describe.each(kinds)('$reportType report comments', (kind) => {
  const thread = vi.fn((input: unknown) => threadPage(input as ThreadInput))
  const create = vi.fn<(input: unknown) => unknown>()
  const onCommentsChange = vi.fn()

  beforeEach(() => {
    thread.mockClear()
    onCommentsChange.mockClear()
    create.mockReset().mockReturnValue({ id: 'new' })
  })

  function renderThread() {
    render(
      <ConfirmDialogProvider>
        <ReportCommentThread
          reportType={kind.reportType}
          reportId={reportId}
          reportOwnerId={null}
          emulatorId="00000000-0000-4000-a000-000000000003"
          onBlockUser={vi.fn()}
          onCommentsChange={onCommentsChange}
        />
      </ConfirmDialogProvider>,
      {
        wrapper: createApiWrapper({
          [kind.threadPath]: thread,
          [kind.createPath]: create,
          'users.me': () => viewer,
          'verifiedDevelopers.isVerifiedDeveloper': () => false,
        }),
      },
    )
  }

  it('shows the first page with the full count and loads the next page on request', async () => {
    const user = userEvent.setup()
    renderThread()

    expect(await screen.findByText('Comment number 20')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Comments (25)' })).toBeInTheDocument()
    expect(screen.queryByText('Comment number 21')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show more comments' }))

    expect(await screen.findByText('Comment number 25')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show more comments' })).not.toBeInTheDocument()
    expect(thread).toHaveBeenLastCalledWith(
      expect.objectContaining({ [kind.reportKey]: reportId, limit: 40, offset: 0 }),
    )
  })

  it('starts again from the first page when the order changes', async () => {
    const user = userEvent.setup()
    renderThread()
    await user.click(await screen.findByRole('button', { name: 'Show more comments' }))
    await screen.findByText('Comment number 25')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Sort comments' }), 'Oldest')

    await waitFor(() =>
      expect(thread).toHaveBeenLastCalledWith(
        expect.objectContaining({ sortBy: 'oldest', limit: 20, offset: 0 }),
      ),
    )
    expect(await screen.findByText('Comment number 6')).toBeInTheDocument()
    expect(screen.queryByText('Comment number 5')).not.toBeInTheDocument()
  })

  it('limits a new comment to the comment length and posts it to this report', async () => {
    const user = userEvent.setup()
    renderThread()
    const editor = await screen.findByPlaceholderText('Write your comment...')

    expect(editor).toHaveAttribute('maxLength', String(CHAR_LIMITS.COMMENT))

    await user.type(editor, 'Runs fine on my setup')
    await user.click(screen.getByRole('button', { name: 'Post Comment' }))

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ [kind.reportKey]: reportId, content: 'Runs fine on my setup' }),
      ),
    )
    await waitFor(() => expect(onCommentsChange).toHaveBeenCalledOnce())
  })
})
