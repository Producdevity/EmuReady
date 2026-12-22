import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { type ReportDeletion } from '@/features/reports/shared/report-deletion.schemas'
import { createApiWrapper, createTestQueryClient } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs, ReportDeletionReason, Role } from '@orm'
import {
  type HandheldReport,
  HandheldReportDetails,
  type PcReport,
  PcReportDetails,
} from './ReportDetails'
import type { ReactNode } from 'react'

const navigation = vi.hoisted(() => ({ push: vi.fn(), back: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation,
  usePathname: () => '/listings/report',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: { id: 'clerk-user' }, isSignedIn: true }),
  useClerk: () => ({ openSignIn: vi.fn() }),
  SignInButton: (props: { children: ReactNode }) => props.children,
}))
vi.mock('@/features/human-verification/client', () => ({
  useSubmitWithHumanVerification:
    () => (callback: (token: string | undefined) => Promise<unknown>) =>
      callback(undefined),
}))
vi.mock('@/rest/http', () => ({ default: { get: async () => ({ data: null }) } }))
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

function handheld(status: ApprovalStatus, deletion: ReportDeletion | null): HandheldReport {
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

function pc(status: ApprovalStatus, deletion: ReportDeletion | null): PcReport {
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

const kinds = [
  {
    kind: 'Handheld',
    router: 'listings',
    reportKey: 'listingId',
    listHref: '/listings',
    muteKind: 'handheld',
    hardware: ['Brand Odin 2', 'Snapdragon 8 Gen 2'],
    render: (status: ApprovalStatus, deletion: ReportDeletion | null) => (
      <HandheldReportDetails report={handheld(status, deletion)} />
    ),
  },
  {
    kind: 'PC',
    router: 'pcListings',
    reportKey: 'pcListingId',
    listHref: '/pc-listings',
    muteKind: 'pc',
    hardware: ['Brand Ryzen 7', 'Integrated Graphics', '32GB RAM', 'Fedora 41'],
    render: (status: ApprovalStatus, deletion: ReportDeletion | null) => (
      <PcReportDetails report={pc(status, deletion)} />
    ),
  },
]

describe.each(kinds)('$kind report details', (kind) => {
  const vote = vi.fn<(input: unknown) => unknown>()
  const remove = vi.fn<(input: unknown) => unknown>()
  const restore = vi.fn<(input: unknown) => unknown>()
  const commentThread = vi.fn<(input: unknown) => unknown>()
  const muteState = vi.fn<(input: unknown) => unknown>()
  const setMute = vi.fn<(input: unknown) => unknown>()

  beforeEach(() => {
    vote.mockReset().mockReturnValue({ userVote: true })
    remove.mockReset().mockReturnValue({ id: 'deleted' })
    restore.mockReset().mockReturnValue({ id: reportId })
    commentThread
      .mockReset()
      .mockReturnValue({ comments: [], pinnedComment: null, total: 0, hasMore: false })
    muteState.mockReset().mockReturnValue({ muted: false, canMute: true })
    setMute.mockReset().mockReturnValue({ muted: true, canMute: true })
    navigation.push.mockReset()
  })

  function show(
    status: ApprovalStatus,
    viewer: { id: string; permissions: string[] },
    queryClient = createTestQueryClient(),
    deletion: ReportDeletion | null = null,
  ) {
    const commentsPath = kind.router === 'listings' ? 'getSortedComments' : 'getComments'
    render(<ConfirmDialogProvider>{kind.render(status, deletion)}</ConfirmDialogProvider>, {
      wrapper: createApiWrapper(
        {
          'users.me': () => ({ ...viewer, role: Role.USER }),
          [`${kind.router}.vote`]: vote,
          [`${kind.router}.delete`]: remove,
          [`${kind.router}.restore`]: restore,
          [`${kind.router}.byId`]: () => null,
          [`${kind.router}.canEdit`]: () => ({
            canEdit: false,
            grant: null,
            remainingMinutes: null,
          }),
          [`${kind.router}.${commentsPath}`]: commentThread,
          'listings.moderatorInfo': () => null,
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

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith(kind.listHref))
    expect(remove).toHaveBeenCalledWith({ id: reportId })
  })

  it('refreshes the report lists after a delete', async () => {
    const user = userEvent.setup()
    const queryClient = createTestQueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    show(ApprovalStatus.PENDING, { id: authorId, permissions: [] }, queryClient)

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith(kind.listHref))
    const paths = invalidate.mock.calls.map(([filters]) => filters?.queryKey?.[0])
    expect(paths).toEqual(expect.arrayContaining([[kind.router, 'get'], ['gameReports']]))
  })

  it('hides delete from the author once the report is approved', async () => {
    show(ApprovalStatus.APPROVED, { id: authorId, permissions: [] })

    await screen.findByText('Runs at full speed')
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument(),
    )
  })

  it('lets a moderator who may delete any report delete an approved one', async () => {
    show(ApprovalStatus.APPROVED, {
      id: 'moderator',
      permissions: [PERMISSIONS.DELETE_ANY_LISTING],
    })

    expect(await screen.findByRole('button', { name: 'Delete' })).toBeInTheDocument()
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
    expect(commentThread).not.toHaveBeenCalled()
  })

  it('sends a vote for this report', async () => {
    const user = userEvent.setup()
    show(ApprovalStatus.APPROVED, { id: 'viewer', permissions: [] })

    await user.click(await screen.findByRole('button', { name: 'Confirm' }))

    await waitFor(() =>
      expect(vote).toHaveBeenCalledWith({
        [kind.reportKey]: reportId,
        value: true,
      }),
    )
  })

  it('shows the new mute state before the server answers and lets the viewer undo it', async () => {
    const user = userEvent.setup()
    const saved = Promise.withResolvers<{ muted: boolean; canMute: boolean }>()
    setMute.mockReturnValueOnce(saved.promise).mockReturnValue({ muted: false, canMute: true })
    show(ApprovalStatus.APPROVED, { id: authorId, permissions: [] })

    await user.click(await screen.findByRole('button', { name: 'Mute notifications' }))
    expect(await screen.findByRole('button', { name: 'Unmute notifications' })).toBeDisabled()
    expect(setMute).toHaveBeenLastCalledWith({ kind: kind.muteKind, reportId, muted: true })

    saved.resolve({ muted: true, canMute: true })
    const unmute = await screen.findByRole('button', { name: 'Unmute notifications' })
    await waitFor(() => expect(unmute).toBeEnabled())
    await user.click(unmute)

    expect(await screen.findByRole('button', { name: 'Mute notifications' })).toBeInTheDocument()
    expect(setMute).toHaveBeenLastCalledWith({ kind: kind.muteKind, reportId, muted: false })
  })

  it('goes back to the saved mute state when saving fails', async () => {
    const user = userEvent.setup()
    setMute.mockImplementation(() => {
      throw new Error('offline')
    })
    show(ApprovalStatus.APPROVED, { id: authorId, permissions: [] })

    await user.click(await screen.findByRole('button', { name: 'Mute notifications' }))

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Mute notifications' })).toBeEnabled(),
    )
    expect(setMute).toHaveBeenCalledOnce()
  })

  it('does not offer muting to viewers who get no notifications about the report', async () => {
    muteState.mockReturnValue({ muted: false, canMute: false })
    show(ApprovalStatus.APPROVED, { id: 'viewer', permissions: [] })

    await waitFor(() => expect(muteState).toHaveBeenCalled())
    await screen.findByText('Runs at full speed')
    expect(screen.queryByRole('button', { name: /mute notifications/i })).not.toBeInTheDocument()
  })
})
