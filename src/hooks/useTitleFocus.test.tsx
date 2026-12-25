import { render, screen } from '@testing-library/react'
import { type ReactNode, useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useTitleFocus } from './useTitleFocus'

const usePathname = vi.hoisted(() => vi.fn<() => string>())
vi.mock('next/navigation', () => ({ usePathname }))

function Page(props: { children: ReactNode }) {
  const mainRef = useRef<HTMLElement>(null)
  useTitleFocus(mainRef)
  return (
    <>
      <button>Menu</button>
      <main ref={mainRef}>{props.children}</main>
    </>
  )
}

function openHome() {
  usePathname.mockReturnValue('/')
  const page = render(<Page>Home</Page>)
  screen.getByRole('button', { name: 'Menu' }).focus()
  usePathname.mockReturnValue('/games')
  return page
}

describe('useTitleFocus', () => {
  it('leaves the focus alone on the first page', () => {
    usePathname.mockReturnValue('/')
    render(
      <Page>
        <h1>Home</h1>
      </Page>,
    )

    expect(document.body).toHaveFocus()
  })

  it('moves the focus to the title, also when the page loads later', async () => {
    const page = openHome()
    page.rerender(<Page>Loading</Page>)
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus()

    page.rerender(
      <Page>
        <h1>216 games</h1>
      </Page>,
    )

    await vi.waitFor(() => expect(screen.getByRole('heading')).toHaveFocus())
  })

  it('keeps the focus that the page has placed itself', () => {
    const page = openHome()
    page.rerender(
      <Page>
        <h1>216 games</h1>
        <button ref={(element) => element?.focus()}>Mario Kart 8 Deluxe</button>
      </Page>,
    )

    expect(screen.getByRole('button', { name: 'Mario Kart 8 Deluxe' })).toHaveFocus()
  })
})
