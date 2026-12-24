import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Main from './Main'

const reloadAfterCrash = vi.hoisted(() => vi.fn())
const scope = vi.hoisted(() => ({ setContext: vi.fn(), setTag: vi.fn(), setLevel: vi.fn() }))
vi.mock('@/lib/reload-after-crash', () => ({ reloadAfterCrash }))
vi.mock('@sentry/nextjs', () => ({
  withScope: (report: (current: typeof scope) => void) => report(scope),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}))

function BrokenPage(): never {
  throw new Error('Module 443208 was instantiated')
}

function PageWithBrokenLink() {
  const [isBroken, setIsBroken] = useState(false)
  if (isBroken) return <BrokenPage />

  function openProfile() {
    window.history.pushState(null, '', '/profile')
    setIsBroken(true)
  }

  return <button onClick={openProfile}>Profile</button>
}

describe('Main', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })
  afterEach(() => vi.restoreAllMocks())

  it('shows that a crashed page is being reloaded', () => {
    reloadAfterCrash.mockReturnValue(true)
    render(
      <Main>
        <BrokenPage />
      </Main>,
    )

    expect(screen.getByText('Reloading the page...')).toBeInTheDocument()
    expect(reloadAfterCrash).toHaveBeenCalledOnce()
  })

  it('reports the page that crashed, not the one the visit started on', () => {
    window.history.replaceState(null, '', '/games')
    render(
      <Main>
        <PageWithBrokenLink />
      </Main>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Profile' }))

    expect(scope.setContext).toHaveBeenCalledWith(
      'errorBoundary',
      expect.objectContaining({ pathname: '/profile' }),
    )
  })

  it('explains the crash without the technical message when it is not reloaded', () => {
    reloadAfterCrash.mockReturnValue(false)
    render(
      <Main>
        <BrokenPage />
      </Main>,
    )

    expect(screen.getByRole('button', { name: 'Please try again' })).toBeInTheDocument()
    expect(screen.getByText(/Something went wrong on this page/)).toBeInTheDocument()
    expect(screen.queryByText(/443208/)).not.toBeInTheDocument()
  })
})
