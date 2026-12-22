import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Main from './Main'

const reloadAfterCrash = vi.hoisted(() => vi.fn())
vi.mock('@/lib/reload-after-crash', () => ({ reloadAfterCrash }))
vi.mock('@sentry/nextjs', () => ({
  withScope: vi.fn(),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}))

function BrokenPage(): never {
  throw new Error('Module 443208 was instantiated')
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
