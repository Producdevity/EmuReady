import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { type ReportDeletion } from '@/features/reports/shared/report-deletion.schemas'
import toast from '@/lib/toast'
import { createApiWrapper, createTestQueryClient } from '@/test/api'
import { type RouterOutput } from '@/types/trpc'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs, ReportDeletionReason, Role } from '@orm'
import { HandheldReportDetails } from './HandheldReportDetails'
import { PcReportDetails } from './PcReportDetails'
import type { ReactNode } from 'react'

const navigation = vi.hoisted(() => ({ push: vi.fn(), back: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation,
  usePathname: () => '/listings/report',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: { id: 'clerk-user' }, isLoaded: true, isSignedIn: true }),
  useClerk: () => ({ openSignIn: vi.fn() }),
  SignInButton: (props: { children: ReactNode }) => props.children,
}))
vi.mock('@/features/human-verification/client', () => ({
  useSubmitWithHumanVerification:
    () => (callback: (token: string | undefined) => Promise<unknown>) =>
      callback(undefined),
}))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
vi.stubGlobal('fetch', async () => Response.json(null))
vi.mock('@/lib/dynamic-imports', async () => ({
  MarkdownEditor: (await import('@/components/ui/form/MarkdownEditor')).MarkdownEditor,
}))

const authorId = '00000000-0000-4000-a000-000000000002'
const reportId = '00000000-0000-4000-a000-000000000001'
const emulatorId = '00000000-0000-4000-a000-000000000003'
const createdAt = new Date('2026-12-01T10:00:00Z')

function part(name: string) {
  return {
    id: `${name}-id`,
    createdAt,
    brandId: 'brand-id',
    modelName: name,
    brand: { id: 'brand-id', createdAt, name: 'Brand' },
  }
}

function baseReport(status: ApprovalStatus) {
  return {
    id: reportId,
    status,
    createdAt,
    gameId: 'game-id',
    emulatorId,
    performanceId: 1,
    notes: 'Runs at full speed',
    authorId,
    processedAt: null,
    processedNotes: null,
    processedByUserId: null,
    pinnedCommentId: null,
    pinnedByUserId: null,
    pinnedAt: null,
    upvoteCount: 3,
    downvoteCount: 1,
    voteCount: 4,
    successRate: 75,
    userVote: null,
    isVerifiedDeveloper: false,
    upVotes: 3,
    downVotes: 1,
    totalVotes: 4,
    game: {
      id: 'game-id',
      status: ApprovalStatus.APPROVED,
      title: 'Test Game',
      createdAt,
      normalizedTitle: null,
      systemId: 'system-id',
      imageUrl: null,
      boxartUrl: null,
      bannerUrl: null,
      tgdbGameId: null,
      metadata: null,
      isErotic: false,
      ageRating: null,
      submittedBy: null,
      submittedAt: null,
      approvedBy: null,
      approvedAt: null,
      system: {
        id: 'system-id',
        name: 'Nintendo Switch',
        key: 'nintendo_switch',
        tgdbPlatformId: null,
      },
    },
    emulator: {
      id: emulatorId,
      name: 'Eden',
      description: null,
      logo: null,
      repositoryUrl: null,
      officialUrl: null,
      androidGithubRepoUrl: null,
      customFieldDefinitions: [],
    },
    performance: { id: 1, label: 'Perfect', rank: 1, description: null },
    customFieldValues: [],
    developerVerifications: [],
    authorRiskProfile: null,
    submissionRiskProfile: null,
  }
}

function handheld(
  status: ApprovalStatus,
  deletion: ReportDeletion | null,
): RouterOutput['listings']['byId'] {
  return {
    ...baseReport(status),
    deletion,
    deviceId: 'Odin 2-id',
    author: { id: authorId, name: 'Report Author', profileImage: null, isBanned: false },
    device: {
      ...part('Odin 2'),
      soc: { id: 'soc-id', name: 'Snapdragon 8 Gen 2' },
    },
    _count: { comments: 0 },
  }
}

function pc(
  status: ApprovalStatus,
  deletion: ReportDeletion | null,
): RouterOutput['pcListings']['byId'] {
  return {
    ...baseReport(status),
    deletion,
    author: { id: authorId, name: 'Report Author', profileImage: null, isBanned: false },
    cpuId: 'Ryzen 7-id',
    cpu: part('Ryzen 7'),
    gpuId: null,
    gpu: null,
    memorySize: 32,
    os: PcOs.LINUX,
    osVersion: 'Fedora 41',
    _count: { comments: 0 },
  }
}

const notSent = Promise.resolve(null)

const kinds = [
  {
    kind: 'Handheld',
    router: 'listings',
    listHref: '/listings',
    muteKind: 'handheld',
    hardware: ['Brand Odin 2', 'Snapdragon 8 Gen 2'],
    page: <HandheldReportDetails reportId={reportId} firstPage={notSent} />,
    report: handheld,
  },
  {
    kind: 'PC',
    router: 'pcListings',
    listHref: '/pc-listings',
    muteKind: 'pc',
    hardware: ['Integrated Graphics', 'Brand Ryzen 7, 32 GB memory, Linux Fedora 41'],
    page: <PcReportDetails reportId={reportId} firstPage={notSent} />,
    report: pc,
  },
]

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'More actions' }))
}

describe.each(kinds)('$kind report details', (kind) => {
  const vote = vi.fn<(input: unknown) => unknown>()
  const remove = vi.fn<(input: unknown) => unknown>()
  const approve = vi.fn<(input: unknown) => unknown>()
  const verify = vi.fn<(input: unknown) => unknown>()
  const restore = vi.fn<(input: unknown) => unknown>()
  const commentThread = vi.fn<(input: unknown) => unknown>()
  const muteState = vi.fn<(input: unknown) => unknown>()
  const setMute = vi.fn<(input: unknown) => unknown>()
  const ratingCounts = vi.fn<(input: unknown) => unknown>()
  let isReportFailing = false
  let storedVote: Promise<boolean | null> | null = null

  beforeEach(() => {
    isReportFailing = false
    storedVote = null
    vote.mockReset().mockReturnValue({ userVote: true })
    remove.mockReset().mockReturnValue({ id: 'deleted' })
    approve.mockReset()
    verify.mockReset().mockReturnValue({ success: true })
    restore.mockReset().mockReturnValue({ id: reportId })
    commentThread
      .mockReset()
      .mockReturnValue({ comments: [], pinnedComment: null, total: 0, hasMore: false })
    muteState.mockReset().mockReturnValue({ muted: false, canMute: true })
    setMute.mockReset().mockReturnValue({ muted: true, canMute: true })
    ratingCounts.mockReset().mockReturnValue([{ rank: 1, label: 'Perfect', count: 0 }])
    navigation.push.mockReset()
    vi.mocked(toast.success).mockClear()
  })

  function show(
    status: ApprovalStatus,
    viewer: { id: string; permissions: string[]; role?: Role },
    queryClient = createTestQueryClient(),
    deletion: ReportDeletion | null = null,
  ) {
    render(<ConfirmDialogProvider>{kind.page}</ConfirmDialogProvider>, {
      wrapper: createApiWrapper(
        {
          'users.me': () => ({ role: Role.USER, ...viewer }),
          [`${kind.router}.vote`]: vote,
          [`${kind.router}.delete`]: remove,
          [`${kind.router}.approve`]: approve,
          [`${kind.router}.verify`]: verify,
          'emulators.getVerifiedDeveloper': () => true,
          [`${kind.router}.restore`]: restore,
          [`${kind.router}.byId`]: async () => {
            if (isReportFailing) throw new Error('No connection')
            return { ...kind.report(status, deletion), userVote: await storedVote }
          },
          [`${kind.router}.canEdit`]: () => ({
            canEdit: false,
            grant: null,
            remainingMinutes: null,
          }),
          [`${kind.router}.getComments`]: commentThread,
          [`${kind.router}.moderatorInfo`]: () => null,
          'reportRatings.counts': ratingCounts,
          'devices.byId': () => ({ id: 'own-device', soc: { id: 'soc-id' } }),
          'userPreferences.get': () => ({ devicePreferences: [] }),
          'reportMute.get': muteState,
          'reportMute.set': setMute,
          'bookmarks.isBookmarked': () => false,
          'bookmarks.status': () => ({ bookmarked: false }),
          'verifiedDevelopers.isVerifiedDeveloper': () => false,
          'users.isVerifiedDeveloper': () => false,
        },
        queryClient,
      ),
    })
  }

  it('shows the hardware of the report', async () => {
    show(ApprovalStatus.APPROVED, { id: 'viewer', permissions: [] })

    for (const value of kind.hardware) {
      expect(await screen.findByText(value)).toBeInTheDocument()
    }
  })

  it('lets the author delete a pending report and returns to the list', async () => {
    const user = userEvent.setup()
    show(ApprovalStatus.PENDING, { id: authorId, permissions: [] })

    await openMenu(user)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Delete report' }))

    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith(kind.listHref))
    expect(remove).toHaveBeenCalledExactlyOnceWith({ id: reportId })
    expect(toast.success).toHaveBeenCalledExactlyOnceWith('Compatibility Report deleted')
  })

  it('refreshes the report lists after a delete', async () => {
    const user = userEvent.setup()
    const queryClient = createTestQueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    show(ApprovalStatus.PENDING, { id: authorId, permissions: [] }, queryClient)

    await openMenu(user)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Delete report' }))

    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith(kind.listHref))
    const paths = invalidate.mock.calls.map(([filters]) => filters?.queryKey?.[0])
    expect(paths).toEqual(expect.arrayContaining([[kind.router, 'get'], ['gameReports']]))
  })

  it('lets a moderator approve a pending report', async () => {
    const user = userEvent.setup()
    approve.mockReturnValue({ status: ApprovalStatus.APPROVED })
    show(ApprovalStatus.PENDING, { id: 'moderator', permissions: [], role: Role.MODERATOR })

    await user.click(await screen.findByRole('button', { name: 'Approve' }))
    await user.click(await screen.findByRole('button', { name: 'Confirm Approval' }))

    await waitFor(() => expect(approve).toHaveBeenCalledExactlyOnceWith({ reportId }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('lets a verified developer of the emulator verify the report', async () => {
    const user = userEvent.setup()
    show(ApprovalStatus.APPROVED, { id: 'developer', permissions: [], role: Role.DEVELOPER })

    await openMenu(user)
    await user.click(await screen.findByRole('button', { name: 'Verify report' }))
    await user.type(await screen.findByRole('textbox', { name: /Notes/ }), ' Same here ')
    await user.click(screen.getByRole('button', { name: 'Verify report' }))

    await waitFor(() =>
      expect(verify).toHaveBeenCalledExactlyOnceWith({ reportId, notes: 'Same here' }),
    )
  })

  it('shows staff a deleted report read-only, with a way to restore it', async () => {
    const user = userEvent.setup()
    show(
      ApprovalStatus.APPROVED,
      { id: 'moderator', permissions: [PERMISSIONS.DELETE_ANY_LISTING] },
      undefined,
      {
        deletedAt: new Date('2026-12-20T10:00:00Z'),
        reason: ReportDeletionReason.SPAM,
        note: null,
        deletedBy: null,
        erasedAt: new Date('2027-03-20T10:00:00Z'),
      },
    )

    await user.click(await screen.findByRole('button', { name: 'Restore' }))

    await waitFor(() => expect(restore).toHaveBeenCalledWith({ id: reportId }))
    expect(screen.getByText('Runs at full speed')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Erase' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /comment/i })).not.toBeInTheDocument()
  })

  it('sends a vote for this report', async () => {
    const user = userEvent.setup()
    show(ApprovalStatus.APPROVED, { id: 'viewer', permissions: [] })

    await user.click(await screen.findByRole('button', { name: 'Yes' }))

    await waitFor(() => expect(vote).toHaveBeenCalledWith({ reportId, value: true }))
  })

  it('keeps showing a vote until the report with it is loaded', async () => {
    const user = userEvent.setup()
    show(ApprovalStatus.APPROVED, { id: 'viewer', permissions: [] })
    const yes = await screen.findByRole('button', { name: 'Yes' })
    const reloaded = Promise.withResolvers<boolean | null>()
    storedVote = reloaded.promise

    await user.click(yes)
    await waitFor(() => expect(vote).toHaveBeenCalled())
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(yes).toHaveAttribute('aria-pressed', 'true')

    await act(async () => reloaded.resolve(true))
    expect(yes).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows the new mute state before the server answers and lets the viewer undo it', async () => {
    const user = userEvent.setup()
    const saved = Promise.withResolvers<{ muted: boolean; canMute: boolean }>()
    setMute.mockReturnValueOnce(saved.promise).mockReturnValue({ muted: false, canMute: true })
    show(ApprovalStatus.APPROVED, { id: authorId, permissions: [] })

    await openMenu(user)
    await user.click(screen.getByRole('button', { name: 'Mute notifications' }))
    await openMenu(user)
    expect(await screen.findByRole('button', { name: 'Unmute notifications' })).toBeDisabled()
    expect(setMute).toHaveBeenLastCalledWith({ kind: kind.muteKind, reportId, muted: true })

    saved.resolve({ muted: true, canMute: true })
    const unmute = await screen.findByRole('button', { name: 'Unmute notifications' })
    await waitFor(() => expect(unmute).toBeEnabled())
    await user.click(unmute)

    await openMenu(user)
    expect(await screen.findByRole('button', { name: 'Mute notifications' })).toBeInTheDocument()
    expect(setMute).toHaveBeenLastCalledWith({ kind: kind.muteKind, reportId, muted: false })
  })

  if (kind.kind === 'Handheld') {
    describe('shared by both report types', () => {
      it('keeps the report when it cannot be loaded again', async () => {
        const queryClient = createTestQueryClient()
        show(ApprovalStatus.APPROVED, { id: 'viewer', permissions: [] }, queryClient)
        await screen.findByText(kind.hardware[0])

        isReportFailing = true
        await act(async () => {
          await queryClient.invalidateQueries({ queryKey: [[kind.router, 'byId']] })
          await new Promise((resolve) => setTimeout(resolve, 0))
        })

        expect(screen.getByText(kind.hardware[0])).toBeInTheDocument()
        expect(screen.queryByText('The report could not be loaded')).not.toBeInTheDocument()
      })

      it('hides delete from the author once the report is approved', async () => {
        const user = userEvent.setup()
        show(ApprovalStatus.APPROVED, { id: authorId, permissions: [] })

        await openMenu(user)
        expect(screen.getByRole('button', { name: 'Mute notifications' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
      })

      it('asks a moderator who may delete any report for a reason', async () => {
        const user = userEvent.setup()
        show(ApprovalStatus.APPROVED, {
          id: 'moderator',
          permissions: [PERMISSIONS.DELETE_ANY_LISTING],
        })

        await openMenu(user)
        await user.click(screen.getByRole('button', { name: 'Delete' }))
        expect(await screen.findByRole('dialog')).toHaveTextContent('Delete Compatibility Report')
        expect(screen.getByRole('combobox', { name: /Reason/ })).toBeInTheDocument()
        expect(remove).not.toHaveBeenCalled()
      })

      it('goes back to the saved mute state when saving fails', async () => {
        const user = userEvent.setup()
        setMute.mockImplementation(() => {
          throw new Error('offline')
        })
        show(ApprovalStatus.APPROVED, { id: authorId, permissions: [] })

        await openMenu(user)
        await user.click(screen.getByRole('button', { name: 'Mute notifications' }))

        await openMenu(user)
        await waitFor(() =>
          expect(screen.getByRole('button', { name: 'Mute notifications' })).toBeEnabled(),
        )
        expect(setMute).toHaveBeenCalledOnce()
      })

      it('does not offer muting to viewers who get no notifications about the report', async () => {
        const user = userEvent.setup()
        muteState.mockReturnValue({ muted: false, canMute: false })
        show(ApprovalStatus.APPROVED, { id: 'viewer', permissions: [] })

        await openMenu(user)
        expect(muteState).toHaveBeenCalled()
        expect(screen.getByRole('button', { name: 'Flag report' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Mute notifications' })).not.toBeInTheDocument()
      })

      it('tells authors that their report waits for approval', async () => {
        show(ApprovalStatus.PENDING, { id: authorId, permissions: [] })

        expect(
          await screen.findByText(
            'Only you and moderators can see this report until it is approved.',
          ),
        ).toBeInTheDocument()
        expect(screen.getByRole('heading', { name: 'Votes' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Yes' })).not.toBeInTheDocument()
      })
    })
  }
})
