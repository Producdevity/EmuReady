import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs, Role } from '@orm'
import { HandheldReportDetails, PcReportDetails } from './ReportDetails'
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
function part(name: string) {
  return { id: `${name}-id`, modelName: name, brand: { name: 'Brand' } }
}

function baseReport(status: ApprovalStatus) {
  return {
    id: '00000000-0000-4000-a000-000000000001',
    status,
    authorId,
    author: { id: authorId, name: 'Report Author', profileImage: null, userBans: [] },
    emulatorId: '00000000-0000-4000-a000-000000000003',
    emulator: { id: '00000000-0000-4000-a000-000000000003', name: 'Eden', logo: null },
    game: {
      id: 'game-id',
      title: 'Test Game',
      imageUrl: null,
      boxartUrl: null,
      bannerUrl: null,
      system: { id: 'system-id', name: 'Nintendo Switch', key: 'nintendo_switch' },
    },
    performance: { id: 1, label: 'Perfect', rank: 1, description: null },
    notes: 'Runs at full speed',
    customFieldValues: [],
    developerVerifications: [],
    isVerifiedDeveloper: false,
    userVote: null,
    createdAt: new Date('2026-12-01T10:00:00Z'),
  }
}

function handheld(status: ApprovalStatus) {
  return {
    ...baseReport(status),
    device: { ...part('Odin 2'), soc: { id: 'soc-id', name: 'Snapdragon 8 Gen 2' } },
    upVotes: 3,
    totalVotes: 4,
  }
}

function pc(status: ApprovalStatus) {
  return {
    ...baseReport(status),
    cpu: part('Ryzen 7'),
    gpu: null,
    memorySize: 32,
    os: PcOs.LINUX,
    osVersion: 'Fedora 41',
    upvotes: 3,
    downvotes: 1,
  }
}

const kinds = [
  {
    kind: 'Handheld',
    router: 'listings',
    reportKey: 'listingId',
    listHref: '/listings',
    hardware: ['Brand Odin 2', 'Snapdragon 8 Gen 2'],
    render: (status: ApprovalStatus) => <HandheldReportDetails report={handheld(status)} />,
  },
  {
    kind: 'PC',
    router: 'pcListings',
    reportKey: 'pcListingId',
    listHref: '/pc-listings',
    hardware: ['Brand Ryzen 7', 'Integrated Graphics', '32GB RAM', 'Fedora 41'],
    render: (status: ApprovalStatus) => <PcReportDetails report={pc(status)} />,
  },
]

describe.each(kinds)('$kind report details', (kind) => {
  const vote = vi.fn<(input: unknown) => unknown>()
  const remove = vi.fn<(input: unknown) => unknown>()

  beforeEach(() => {
    vote.mockReset().mockReturnValue({ userVote: true })
    remove.mockReset().mockReturnValue({ id: 'deleted' })
    navigation.push.mockReset()
  })

  function show(status: ApprovalStatus, viewer: { id: string; permissions: string[] }) {
    const commentsPath = kind.router === 'listings' ? 'getSortedComments' : 'getComments'
    render(<ConfirmDialogProvider>{kind.render(status)}</ConfirmDialogProvider>, {
      wrapper: createApiWrapper({
        'users.me': () => ({ ...viewer, role: Role.USER }),
        [`${kind.router}.vote`]: vote,
        [`${kind.router}.delete`]: remove,
        [`${kind.router}.byId`]: () => null,
        [`${kind.router}.canEdit`]: () => ({ canEdit: false, grant: null, remainingMinutes: null }),
        [`${kind.router}.${commentsPath}`]: () => ({
          comments: [],
          pinnedComment: null,
          total: 0,
          hasMore: false,
        }),
        'listings.moderatorInfo': () => null,
        'bookmarks.isBookmarked': () => false,
        'bookmarks.status': () => ({ bookmarked: false }),
        'verifiedDevelopers.isVerifiedDeveloper': () => false,
        'users.isVerifiedDeveloper': () => false,
      }),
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
    expect(remove).toHaveBeenCalledWith({ id: '00000000-0000-4000-a000-000000000001' })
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

  it('sends a vote for this report', async () => {
    const user = userEvent.setup()
    show(ApprovalStatus.APPROVED, { id: 'viewer', permissions: [] })

    await user.click(await screen.findByRole('button', { name: 'Confirm' }))

    await waitFor(() =>
      expect(vote).toHaveBeenCalledWith({
        [kind.reportKey]: '00000000-0000-4000-a000-000000000001',
        value: true,
      }),
    )
  })
})
