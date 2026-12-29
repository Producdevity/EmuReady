import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import superjson from 'superjson'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Role } from '@orm'
import { api, TRPCProvider } from './api'

let sessionId: string | null | undefined = 'session-a'
let ownerId: string | null = '00000000-0000-4000-a000-000000000001'
const firstOwner = '00000000-0000-4000-a000-000000000001'
const secondOwner = '00000000-0000-4000-a000-000000000002'

vi.mock('@clerk/nextjs', () => ({
  useAuth: () => ({ sessionId, userId: ownerId, isLoaded: sessionId !== undefined }),
}))

function responseFor(id: string | null) {
  const data = id ? { id, name: id, email: null, role: Role.USER, permissions: [] } : null
  return new Response(JSON.stringify([{ result: { data: superjson.serialize(data) } }]), {
    headers: { 'content-type': 'application/json' },
  })
}

const fetchQuery = vi.fn(async () => responseFor(ownerId))

function Profile() {
  const query = api.users.me.useQuery()
  return (
    <output aria-label="Profile owner">
      {query.isPending ? 'Loading' : (query.data?.id ?? 'Signed out')}
    </output>
  )
}

function App() {
  return (
    <TRPCProvider>
      <Profile />
      <Draft />
    </TRPCProvider>
  )
}

function Draft() {
  const [value, setValue] = useState('')
  return (
    <input aria-label="Search draft" value={value} onChange={(ev) => setValue(ev.target.value)} />
  )
}

beforeEach(() => {
  sessionId = 'session-a'
  ownerId = firstOwner
  fetchQuery.mockReset().mockImplementation(async () => responseFor(ownerId))
  vi.stubGlobal('fetch', fetchQuery)
})

afterEach(() => {
  vi.unstubAllGlobals()
  document.cookie = '__session=; Max-Age=0'
  document.cookie = '__client_uat=; Max-Age=0'
})

function setSessionCookie(sid: string, secondsLeft: number) {
  const payload = btoa(JSON.stringify({ sid, exp: Date.now() / 1000 + secondsLeft }))
  document.cookie = `__session=header.${payload}.signature`
}

it.each(['account switch', 'sign out', 'sign in'] as const)(
  'isolates cached profile data on %s',
  async (transition) => {
    if (transition === 'sign in') {
      sessionId = null
      ownerId = null
    }
    const view = render(<App />)
    await waitFor(() =>
      expect(screen.getByLabelText('Profile owner')).toHaveTextContent(ownerId ?? 'Signed out'),
    )
    if (transition === 'sign out') {
      sessionId = null
      ownerId = null
    } else {
      sessionId = 'session-b'
      ownerId = secondOwner
    }
    view.rerender(<App />)
    expect(screen.getByLabelText('Profile owner')).not.toHaveTextContent(firstOwner)
    await waitFor(() =>
      expect(screen.getByLabelText('Profile owner')).toHaveTextContent(ownerId ?? 'Signed out'),
    )
    expect(fetchQuery).toHaveBeenCalledTimes(2)
  },
)

it('preserves the cache while the active session stays the same', async () => {
  const view = render(<App />)
  await screen.findByText(firstOwner)
  view.rerender(<App />)
  expect(screen.getByLabelText('Profile owner')).toHaveTextContent(firstOwner)
  expect(fetchQuery).toHaveBeenCalledOnce()
})

it.each(['session-a', null])(
  'asks once when the cookies already tell the session %s',
  async (id) => {
    if (id) setSessionCookie(id, 60)
    sessionId = undefined
    ownerId = id ? firstOwner : null
    const view = render(<App />)
    await screen.findByText(ownerId ?? 'Signed out')
    fireEvent.change(screen.getByLabelText('Search draft'), { target: { value: 'Mario' } })

    sessionId = id
    view.rerender(<App />)

    expect(screen.getByLabelText('Search draft')).toHaveValue('Mario')
    expect(screen.getByLabelText('Profile owner')).toHaveTextContent(ownerId ?? 'Signed out')
    expect(fetchQuery).toHaveBeenCalledOnce()
  },
)

it.each(['an expired token', 'no token of a signed-in browser'] as const)(
  'waits for Clerk with %s',
  async (cookie) => {
    if (cookie === 'an expired token') setSessionCookie('session-a', -60)
    else document.cookie = '__client_uat=1766600000'
    sessionId = undefined
    const view = render(<App />)
    await act(async () => {})
    expect(fetchQuery).not.toHaveBeenCalled()

    sessionId = 'session-a'
    view.rerender(<App />)

    await screen.findByText(firstOwner)
    expect(fetchQuery).toHaveBeenCalledOnce()
  },
)

it('asks without Clerk after a while, and again when Clerk does load', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  try {
    setSessionCookie('session-a', -60)
    sessionId = undefined
    ownerId = null
    const view = render(<App />)
    await act(() => vi.advanceTimersByTimeAsync(3000))
    await screen.findByText('Signed out')

    sessionId = 'session-a'
    ownerId = firstOwner
    view.rerender(<App />)

    await screen.findByText(firstOwner)
    expect(fetchQuery).toHaveBeenCalledTimes(2)
  } finally {
    vi.useRealTimers()
  }
})

it('discards a late initial-loading response after another session resolves', async () => {
  sessionId = undefined
  ownerId = null
  const older = Promise.withResolvers<Response>()
  fetchQuery.mockImplementationOnce(() => older.promise)
  const view = render(<App />)
  try {
    await waitFor(() => expect(fetchQuery).toHaveBeenCalledOnce())
    sessionId = 'session-a'
    ownerId = firstOwner
    view.rerender(<App />)
    await screen.findByText(firstOwner)
    await act(async () => older.resolve(responseFor(null)))
    expect(screen.getByLabelText('Profile owner')).toHaveTextContent(firstOwner)
  } finally {
    older.resolve(responseFor(null))
  }
})

it.each(['initial loading', 'later account switch'] as const)(
  'discards completed loading-period data on %s',
  async (transition) => {
    if (transition === 'initial loading') {
      sessionId = undefined
      setSessionCookie('session-a', 60)
    }
    const view = render(<App />)
    await screen.findByText(firstOwner)
    if (transition === 'later account switch') {
      sessionId = undefined
      view.rerender(<App />)
      await waitFor(() => expect(fetchQuery).toHaveBeenCalledTimes(2))
      await screen.findByText(firstOwner)
    }
    fireEvent.change(screen.getByLabelText('Search draft'), { target: { value: 'Mario' } })
    const next = Promise.withResolvers<Response>()
    fetchQuery.mockImplementation(() => next.promise)
    try {
      sessionId = 'session-b'
      ownerId = secondOwner
      view.rerender(<App />)
      expect(screen.getByLabelText('Profile owner')).not.toHaveTextContent(firstOwner)
      if (transition === 'initial loading')
        expect(screen.getByLabelText('Search draft')).toHaveValue('Mario')
      await waitFor(() =>
        expect(fetchQuery).toHaveBeenCalledTimes(transition === 'initial loading' ? 2 : 3),
      )
      await act(async () => next.resolve(responseFor(secondOwner)))
      await screen.findByText(secondOwner)
    } finally {
      next.resolve(responseFor(secondOwner))
    }
  },
)

it('isolates a later session even when auth passes through loading', async () => {
  const view = render(<App />)
  await screen.findByText(firstOwner)
  fireEvent.change(screen.getByLabelText('Search draft'), { target: { value: 'Private draft' } })
  sessionId = undefined
  ownerId = null
  view.rerender(<App />)
  expect(screen.getByLabelText('Profile owner')).not.toHaveTextContent(firstOwner)
  expect(screen.getByLabelText('Search draft')).toHaveValue('')
  sessionId = 'session-b'
  ownerId = secondOwner
  view.rerender(<App />)
  await screen.findByText(secondOwner)
  expect(screen.getByLabelText('Profile owner')).not.toHaveTextContent(firstOwner)
})

it('keeps a late response from the previous session out of the current cache', async () => {
  const older = Promise.withResolvers<Response>()
  fetchQuery.mockImplementationOnce(() => older.promise)
  const view = render(<App />)
  try {
    await waitFor(() => expect(fetchQuery).toHaveBeenCalledOnce())
    sessionId = 'session-b'
    ownerId = secondOwner
    view.rerender(<App />)
    await screen.findByText(secondOwner)
    await act(async () => older.resolve(responseFor(firstOwner)))
    expect(screen.getByLabelText('Profile owner')).toHaveTextContent(secondOwner)
  } finally {
    older.resolve(responseFor(firstOwner))
  }
})
