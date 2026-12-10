import { act } from '@testing-library/react'
import { Suspense, useEffect } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import PageViewTracker from '@/components/PageViewTracker'
import storageKeys from '@/data/storageKeys'
import { trackEvent } from './trackEvent'

vi.mock('next/navigation', () => ({ usePathname: () => '/users/user-1' }))
vi.mock('@/lib/env', () => ({
  env: { ENABLE_ANALYTICS: true, GA_ID: 'G-TEST', IS_PRODUCTION_BUILD: true },
}))

const storage = new Map<string, string>()
const queue = vi.fn<NonNullable<Window['gtag']>>()
let root: Root | undefined

function Page() {
  useEffect(() => trackEvent('page_not_found', {}), [])
  return <p>Page</p>
}

function App() {
  return (
    <>
      <Suspense fallback={null}>
        <PageViewTracker />
      </Suspense>
      <Suspense fallback={null}>
        <Page />
      </Suspense>
    </>
  )
}

beforeEach(() => {
  storage.set(storageKeys.cookies.consent, 'true')
  storage.set(
    storageKeys.cookies.preferences,
    JSON.stringify({ necessary: true, analytics: true, performance: false }),
  )
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  })
  window.gtag = queue
  window.history.replaceState(null, '', '/users/user-1?search=secret')
  document.title = 'Jane Doe | User Profile'
})

afterEach(() => {
  act(() => root?.unmount())
  document.body.replaceChildren()
  document.head.querySelector('script[src*="googletagmanager.com"]')?.remove()
  delete window.gtag
  window.history.replaceState(null, '', '/')
  vi.unstubAllGlobals()
})

it('sets the cleaned page before any event when a page with stored consent hydrates', async () => {
  const container = document.createElement('div')
  document.body.append(container)
  container.innerHTML = renderToString(<App />)

  await act(async () => {
    root = hydrateRoot(container, <App />)
  })

  const commands = queue.mock.calls.map((call) => (call[0] === 'event' ? call[1] : call[0]))
  expect(commands).toContain('page_not_found')
  expect(commands).toContain('page_view')
  expect(commands.indexOf('set')).toBeLessThan(commands.indexOf('page_not_found'))
  expect(commands.indexOf('set')).toBeLessThan(commands.indexOf('page_view'))
  expect(queue).toHaveBeenCalledWith(
    'set',
    expect.objectContaining({ page_location: `${window.location.origin}/users/:id` }),
  )
  const sent = JSON.stringify(queue.mock.calls)
  expect(sent).not.toContain('secret')
  expect(sent).not.toContain('user-1')
  expect(sent).not.toContain('Jane Doe')
})
