import { act, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { UrlProvider, useSearchParams } from './navigation'

function historyMethod(name: 'pushState' | 'replaceState'): unknown {
  return Reflect.get(window.history, name)
}

function CurrentSearch() {
  return <output>{useSearchParams().toString()}</output>
}

beforeEach(() => {
  window.history.replaceState(null, '', '/')
})

describe('UrlProvider', () => {
  it('starts from the current address', () => {
    window.history.replaceState(null, '', '/?page=2')

    render(
      <UrlProvider>
        <CurrentSearch />
      </UrlProvider>,
    )

    expect(screen.getByRole('status')).toHaveTextContent('page=2')
  })

  it.each(['pushState', 'replaceState'] as const)('follows %s like the router', async (method) => {
    render(
      <UrlProvider>
        <CurrentSearch />
      </UrlProvider>,
    )

    await act(async () => window.history[method](null, '', '/?search=zelda'))

    expect(screen.getByRole('status')).toHaveTextContent('search=zelda')
  })

  it('stops following the address once it is unmounted', () => {
    const original = historyMethod('pushState')
    const { unmount } = render(
      <UrlProvider>
        <CurrentSearch />
      </UrlProvider>,
    )
    expect(historyMethod('pushState')).not.toBe(original)

    unmount()

    expect(historyMethod('pushState')).toBe(original)
  })
})
