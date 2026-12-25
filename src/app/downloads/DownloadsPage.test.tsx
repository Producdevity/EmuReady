import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { EntitlementSource } from '@orm'
import { DownloadsPage } from './DownloadsPage'

const mocks = vi.hoisted(() => ({
  isSignedIn: true,
  releases: {} as Record<string, unknown>,
  access: vi.fn(),
  signDownload: vi.fn(),
  claim: vi.fn(),
  assign: vi.fn(),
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
      latest: {
        useQuery: (input: { channel: string }) => ({
          data: mocks.releases[input.channel] ?? null,
          isPending: false,
          isError: false,
        }),
      },
      signDownload: { useMutation: () => ({ mutateAsync: mocks.signDownload }) },
    },
    entitlements: {
      getMy: { useQuery: mocks.access },
      linkPatreonStart: { useMutation: () => ({ mutate: vi.fn() }) },
      claimPlayOrder: { useMutation: () => ({ mutate: mocks.claim }) },
    },
  },
}))

const stable = {
  id: 'stable-1',
  channel: 'stable',
  versionName: '1.14.2',
  versionCode: 11402,
  apkUrl: 'https://cdn.test/android/stable/emuready-1.14.2.apk',
  sizeBytes: 90_177_536,
  sha256: '41b7e09c',
  createdAt: new Date('2026-12-18T12:00:00Z'),
  notes: 'Shared files stay readable after closing EmuReady.',
}
const beta = {
  ...stable,
  id: 'beta-1',
  channel: 'beta',
  versionName: '1.15.0',
  versionCode: 11500,
  apkUrl: 'https://cdn.test/android/beta/emuready-1.15.0.apk',
  sha256: '9f2c41d7',
}

function setAccess(sources: EntitlementSource[]) {
  mocks.access.mockImplementation((_input: unknown, options: { enabled: boolean }) => ({
    data: options.enabled
      ? {
          eligible: sources.length > 0,
          playVerificationEnabled: true,
          items: sources.map((source) => ({
            source,
            grantedAt: new Date('2026-10-03T12:00:00Z'),
          })),
        }
      : undefined,
    isPending: !options.enabled,
    isError: false,
  }))
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('location', { href: window.location.href, assign: mocks.assign })
  Element.prototype.scrollIntoView = vi.fn()
  mocks.isSignedIn = true
  mocks.releases = { stable, beta }
  setAccess([])
})

const betaCard = () => within(screen.getByRole('region', { name: /^Beta/ }))

it('downloads the stable app without an account', async () => {
  mocks.isSignedIn = false
  render(<DownloadsPage />)

  fireEvent.click(screen.getByRole('button', { name: 'Download APK' }))

  expect(await screen.findByRole('button', { name: 'Download started' })).toBeInTheDocument()
  expect(mocks.assign).toHaveBeenCalledExactlyOnceWith(stable.apkUrl)
  expect(mocks.signDownload).not.toHaveBeenCalled()
  expect(screen.getByRole('region', { name: 'Changes in 1.14.2' })).toHaveTextContent(stable.notes)
  expect(screen.getByText('SHA-256 of emuready-1.14.2.apk')).toBeInTheDocument()
})

it('asks a visitor to sign in for the beta only', () => {
  mocks.isSignedIn = false
  render(<DownloadsPage />)

  expect(betaCard().getByRole('button', { name: 'Sign in for beta access' })).toBeInTheDocument()
  expect(betaCard().queryByRole('button', { name: 'Download beta' })).not.toBeInTheDocument()
  expect(betaCard().queryByText('Patreon', { selector: 'span' })).not.toBeInTheDocument()
})

it('signs the download of a user with access, so that it is recorded', async () => {
  setAccess([EntitlementSource.PLAY])
  mocks.signDownload.mockResolvedValue({ url: 'https://signed.test/beta.apk' })
  render(<DownloadsPage />)

  expect(betaCard().getByText('9f2c41d7')).toBeInTheDocument()
  fireEvent.click(betaCard().getByRole('button', { name: 'Download beta' }))

  await waitFor(() => expect(mocks.assign).toHaveBeenCalledWith('https://signed.test/beta.apk'))
  expect(mocks.signDownload).toHaveBeenCalledExactlyOnceWith({ releaseId: 'beta-1' })
  expect(screen.queryByRole('button', { name: 'Verify' })).not.toBeInTheDocument()
})

it('explains how to get access without offering the beta', () => {
  render(<DownloadsPage />)

  expect(betaCard().queryByRole('button', { name: 'Download beta' })).not.toBeInTheDocument()
  expect(betaCard().getByRole('link', { name: 'Google Play purchase' })).toBeInTheDocument()
  expect(betaCard().getByRole('link', { name: 'Patreon' })).toBeInTheDocument()
  expect(betaCard().getByText(/version code 11500\./)).toBeInTheDocument()
})

it('links to Google Play while there is no APK', () => {
  mocks.releases = {}
  render(<DownloadsPage />)

  expect(screen.queryByRole('button', { name: 'Download APK' })).not.toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: 'Google Play' })).toHaveLength(2)
  expect(betaCard().getByText('No beta is available right now.')).toBeInTheDocument()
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
