import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import storageKeys from '@/data/storageKeys'
import { useAnalyticsConsent } from '@/hooks/useAnalyticsConsent'
import { setAnalyticsUserProperties, trackEvent } from '@/lib/analytics'
import { Role } from '@orm'
import AnalyticsUserTracker from './AnalyticsUserTracker'

const NOW = new Date('2026-12-10T12:00:00Z')
const clerk = vi.hoisted(() => ({ useSession: vi.fn(), useUser: vi.fn() }))
const me = vi.hoisted(() => ({ useQuery: vi.fn() }))
const storage = new Map<string, string>()

vi.mock('@clerk/nextjs', () => clerk)
vi.mock('@/lib/api', () => ({ api: { users: { me } } }))
vi.mock('@/hooks/useAnalyticsConsent', () => ({ useAnalyticsConsent: vi.fn() }))
vi.mock('@/lib/analytics', () => ({ setAnalyticsUserProperties: vi.fn(), trackEvent: vi.fn() }))

function minutesAgo(minutes: number) {
  return new Date(NOW.getTime() - minutes * 60_000)
}

function signIn(
  options: {
    sessionId?: string
    sessionAge?: number
    accountAge?: number
    provider?: string
    role?: Role
  } = {},
) {
  clerk.useUser.mockReturnValue({
    isLoaded: true,
    user: {
      createdAt: minutesAgo(options.accountAge ?? 60 * 24),
      externalAccounts: options.provider ? [{ provider: options.provider }] : [],
      primaryEmailAddress: { emailAddress: 'jane@example.com' },
    },
  })
  me.useQuery.mockReturnValue({ data: { role: options.role ?? Role.USER } })
  clerk.useSession.mockReturnValue({
    session: {
      id: options.sessionId ?? 'sess_1',
      createdAt: minutesAgo(options.sessionAge ?? 1),
    },
  })
}

describe('AnalyticsUserTracker', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW })
    storage.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    vi.mocked(useAnalyticsConsent).mockReturnValue(true)
    me.useQuery.mockReturnValue({ data: undefined })
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('sends and stores nothing without analytics consent', () => {
    vi.mocked(useAnalyticsConsent).mockReturnValue(false)
    signIn()

    render(<AnalyticsUserTracker />)

    expect(setAnalyticsUserProperties).not.toHaveBeenCalled()
    expect(trackEvent).not.toHaveBeenCalled()
    expect(storage.size).toBe(0)
  })

  it('waits until the user is loaded', () => {
    clerk.useUser.mockReturnValue({ isLoaded: false, user: undefined })
    clerk.useSession.mockReturnValue({ session: undefined })

    render(<AnalyticsUserTracker />)

    expect(setAnalyticsUserProperties).not.toHaveBeenCalled()
  })

  it('marks a signed-out visitor as anonymous', () => {
    clerk.useUser.mockReturnValue({ isLoaded: true, user: null })
    clerk.useSession.mockReturnValue({ session: null })

    render(<AnalyticsUserTracker />)

    expect(setAnalyticsUserProperties).toHaveBeenCalledExactlyOnceWith({
      signed_in: false,
      user_role: 'anonymous',
    })
    expect(trackEvent).not.toHaveBeenCalled()
  })

  it('reports the stored role once it has loaded', () => {
    signIn()
    me.useQuery.mockReturnValue({ data: undefined })
    const view = render(<AnalyticsUserTracker />)
    expect(setAnalyticsUserProperties).not.toHaveBeenCalled()

    signIn({ role: Role.MODERATOR })
    view.rerender(<AnalyticsUserTracker />)

    expect(setAnalyticsUserProperties).toHaveBeenCalledExactlyOnceWith({
      signed_in: true,
      user_role: 'moderator',
    })
  })

  it('sends login once per session, also after a reload', () => {
    signIn({ provider: 'discord' })

    render(<AnalyticsUserTracker />)
    cleanup()
    render(<AnalyticsUserTracker />)

    expect(trackEvent).toHaveBeenCalledExactlyOnceWith('login', { method: 'discord' })
    expect(storage.get(storageKeys.analytics.trackedSessionId)).toBe('sess_1')
  })

  it('sends another login for a new session', () => {
    signIn()
    const view = render(<AnalyticsUserTracker />)

    signIn({ sessionId: 'sess_2' })
    view.rerender(<AnalyticsUserTracker />)

    expect(trackEvent).toHaveBeenCalledTimes(2)
  })

  it('sends sign_up for an account that was just created', () => {
    signIn({ accountAge: 2 })

    render(<AnalyticsUserTracker />)

    expect(trackEvent).toHaveBeenCalledExactlyOnceWith('sign_up', { method: 'email' })
  })

  it('ignores a session from before this visit', () => {
    signIn({ sessionAge: 11 })

    render(<AnalyticsUserTracker />)

    expect(trackEvent).not.toHaveBeenCalled()
  })

  it('never sends the email address or session ID', () => {
    signIn({ accountAge: 2 })

    render(<AnalyticsUserTracker />)

    const sent = JSON.stringify([
      ...vi.mocked(trackEvent).mock.calls,
      ...vi.mocked(setAnalyticsUserProperties).mock.calls,
    ])
    expect(sent).not.toContain('jane@example.com')
    expect(sent).not.toContain('sess_1')
  })
})
