import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { EntitlementSource } from '@orm'
import { DownloadsPage } from './DownloadsPage'

const mocks = vi.hoisted(() => ({
  isSignedIn: true,
  release: vi.fn(),
  access: vi.fn(),
  signDownload: vi.fn(),
  claim: vi.fn(),
}))

vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ isLoaded: true, isSignedIn: mocks.isSignedIn }),
  SignInButton: (props: { children: React.ReactNode }) => props.children,
}))
vi.mock('@/lib/analytics', () => ({ trackEvent: vi.fn() }))
vi.mock('@/lib/api', () => ({
  api: {
    useUtils: () => ({ entitlements: { getMy: { invalidate: vi.fn() } } }),
    releases: {
      latest: { useQuery: mocks.release },
      signDownload: { useMutation: () => ({ mutateAsync: mocks.signDownload }) },
    },
    entitlements: {
      getMy: { useQuery: mocks.access },
      linkPatreonStart: { useMutation: () => ({ mutate: vi.fn() }) },
      claimPlayOrder: { useMutation: () => ({ mutate: mocks.claim }) },
    },
  },
}))

const release = {
  id: 'release-1',
  versionName: '1.15.0',
  versionCode: 11500,
  sizeBytes: 92_274_688,
  sha256: '9f2c41d7',
  createdAt: new Date('2026-12-22T12:00:00Z'),
}

function setAccess(sources: EntitlementSource[]) {
  mocks.access.mockReturnValue({
    data: {
      eligible: sources.length > 0,
      playVerificationEnabled: true,
      items: sources.map((source) => ({ source, grantedAt: new Date('2026-10-03T12:00:00Z') })),
    },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.isSignedIn = true
  mocks.release.mockReturnValue({ data: release })
  setAccess([])
})

it('offers the download and its checksum to a user with access', () => {
  setAccess([EntitlementSource.PLAY])
  mocks.signDownload.mockReturnValue(new Promise(() => {}))
  render(<DownloadsPage />)

  const beta = within(screen.getByRole('region', { name: 'EmuReady Beta' }))
  expect(beta.getByText(/Build 11500, 88\.0 MB/)).toBeInTheDocument()
  expect(beta.getByText('9f2c41d7')).toBeInTheDocument()
  fireEvent.click(beta.getByRole('button', { name: 'Download' }))
  expect(mocks.signDownload).toHaveBeenCalledExactlyOnceWith({ releaseId: 'release-1' })
  expect(screen.queryByRole('button', { name: 'Verify' })).not.toBeInTheDocument()
})

it('explains how to get access without offering the download', () => {
  render(<DownloadsPage />)

  const beta = within(screen.getByRole('region', { name: 'EmuReady Beta' }))
  expect(beta.queryByRole('button', { name: 'Download' })).not.toBeInTheDocument()
  expect(beta.getByRole('link', { name: 'Google Play' })).toBeInTheDocument()
  expect(beta.getByText(/needs a purchase on Google Play/)).toBeInTheDocument()
})

it('sends the order number of a Google Play purchase', async () => {
  render(<DownloadsPage />)

  fireEvent.click(screen.getByRole('button', { name: 'Verify' }))
  const dialog = within(await screen.findByRole('dialog'))
  fireEvent.change(dialog.getByLabelText('Order number'), {
    target: { value: ' GPA.1234-5678-9012-34567 ' },
  })
  fireEvent.click(dialog.getByRole('button', { name: 'Verify purchase' }))
  expect(mocks.claim).toHaveBeenCalledExactlyOnceWith({ orderId: 'GPA.1234-5678-9012-34567' })
})

it('loads nothing for a visitor', () => {
  mocks.isSignedIn = false
  render(<DownloadsPage />)

  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  expect(mocks.release).not.toHaveBeenCalled()
  expect(mocks.access).not.toHaveBeenCalled()
})
