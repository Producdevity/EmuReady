import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { CHAR_LIMITS } from '@/data/constants'
import { createApiWrapper } from '@/test/api'
import { pickChoice } from '@/test/choices'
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
    userVote: null as boolean | null,
    user: { id: `author-${index}`, name: `Author ${index}`, profileImage: null, role: Role.USER },
    replies: [],
    replyCount: 0,
  }
}

let stored = [comment(1)]

interface ThreadInput {
  sortBy: string
  limit: number
  offset: number
}

function threadPage(input: ThreadInput) {
  if (input.limit > 100) throw new Error('The limit is 100')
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
    threadPath: 'listings.getComments',
    createPath: 'listings.createComment',
    votePath: 'listings.voteComment',
  },
  {
    reportType: 'pc' as const,
    threadPath: 'pcListings.getComments',
    createPath: 'pcListings.createComment',
    votePath: 'pcListings.voteComment',
  },
]

describe.each(kinds)('$reportType report comments', (kind) => {
  type ThreadPage = ReturnType<typeof threadPage>
  const thread = vi.fn((input: unknown): ThreadPage | Promise<ThreadPage> =>
    threadPage(input as ThreadInput),
  )
  const create = vi.fn<(input: unknown) => unknown>()
  const onCommentsChange = vi.fn()

  beforeEach(() => {
    stored = Array.from({ length: 25 }, (_, index) => comment(index + 1))
    thread.mockReset().mockImplementation((input) => threadPage(input as ThreadInput))
    onCommentsChange.mockClear()
    create.mockReset().mockReturnValue({ id: 'new' })
  })

  afterEach(() => window.history.replaceState(null, '', '/'))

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
          [kind.votePath]: () => ({ success: true }),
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
    expect(screen.getByRole('heading', { name: '25 comments' })).toBeInTheDocument()
    expect(screen.queryByText('Comment number 21')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show more comments' }))

    expect(await screen.findByText('Comment number 25')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show more comments' })).not.toBeInTheDocument()
    expect(thread).toHaveBeenLastCalledWith(
      expect.objectContaining({ reportId, limit: 20, offset: 20 }),
    )
  })

  it('keeps showing a vote until the comments with it are loaded', async () => {
    const user = userEvent.setup()
    stored = [comment(1)]
    renderThread()
    const upvote = await screen.findByRole('button', { name: 'Upvote comment' })
    let answer: (page: ThreadPage) => void = () => undefined
    thread.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))

    await user.click(upvote)
    await waitFor(() => expect(thread).toHaveBeenCalledTimes(2))
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(upvote).toHaveAttribute('aria-pressed', 'true')

    stored = [{ ...comment(1), score: 1, userVote: true }]
    await act(async () => answer(threadPage({ sortBy: 'newest', limit: 20, offset: 0 })))
    expect(upvote).toHaveAttribute('aria-pressed', 'true')
  })

  it('starts again from the first page when the order changes', async () => {
    const user = userEvent.setup()
    renderThread()
    await user.click(await screen.findByRole('button', { name: 'Show more comments' }))
    await screen.findByText('Comment number 25')

    pickChoice(screen.getByRole('combobox', { name: 'Sort comments' }), 'Oldest')

    await waitFor(() =>
      expect(thread).toHaveBeenLastCalledWith(
        expect.objectContaining({ sortBy: 'oldest', limit: 20, offset: 0 }),
      ),
    )
    expect(await screen.findByText('Comment number 6')).toBeInTheDocument()
    expect(screen.queryByText('Comment number 5')).not.toBeInTheDocument()
  })

  it('shows a thread of more than 100 comments to its end', async () => {
    stored = Array.from({ length: 130 }, (_, index) => comment(index + 1))
    const user = userEvent.setup()
    renderThread()

    for (const last of [40, 60, 80, 100, 120, 130]) {
      await user.click(await screen.findByRole('button', { name: 'Show more comments' }))
      expect(await screen.findByText(`Comment number ${last}`)).toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: 'Show more comments' })).not.toBeInTheDocument()
  })

  it('keeps the loaded comments when the next ones fail, and asks again on request', async () => {
    const user = userEvent.setup()
    renderThread()
    await screen.findByText('Comment number 20')
    thread.mockImplementationOnce(() => {
      throw new Error('No connection')
    })
    await user.click(screen.getByRole('button', { name: 'Show more comments' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('More comments could not be loaded.')
    expect(screen.getByText('Comment number 20')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show more comments' }))
    expect(await screen.findByText('Comment number 25')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('loads more comments until it finds the one that the address names', async () => {
    stored = Array.from({ length: 130 }, (_, index) => comment(index + 1))
    window.history.replaceState(null, '', `#comment-${comment(70).id}`)
    renderThread()

    expect(await screen.findByText('Comment number 70')).toBeInTheDocument()
    expect(screen.queryByText('Comment number 81')).not.toBeInTheDocument()
  })

  it('stops looking for a linked comment after 200 comments', async () => {
    stored = Array.from({ length: 300 }, (_, index) => comment(index + 1))
    window.history.replaceState(null, '', '#comment-gone')
    renderThread()

    expect(await screen.findByText('Comment number 200')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Show more comments' })).toBeEnabled(),
    )
    expect(thread).toHaveBeenCalledTimes(10)
  })

  it('limits a new comment to the comment length and posts it to this report', async () => {
    const user = userEvent.setup()
    renderThread()
    await user.click(await screen.findByRole('button', { name: 'Write a comment' }))
    const editor = await screen.findByRole('textbox')

    expect(editor).toHaveAttribute('maxLength', String(CHAR_LIMITS.COMMENT))

    await user.type(editor, 'Runs fine on my setup')
    await user.click(screen.getByRole('button', { name: 'Post' }))

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ reportId, content: 'Runs fine on my setup' }),
      ),
    )
    await waitFor(() => expect(onCommentsChange).toHaveBeenCalledOnce())
  })
})
