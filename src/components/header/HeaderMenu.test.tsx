import { fireEvent, render, screen, within } from '@testing-library/react'
import { type ReactNode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import { HeaderMenu } from './HeaderMenu'

const { trackEvent, useUser } = vi.hoisted(() => ({ trackEvent: vi.fn(), useUser: vi.fn() }))

vi.mock('@clerk/nextjs', () => ({
  useUser,
  SignUpButton: (props: { children: ReactNode }) => props.children,
  SignOutButton: (props: { children: ReactNode }) => props.children,
}))
vi.mock('next/navigation', () => ({ usePathname: () => '/games/some-game' }))
vi.mock('@/lib/analytics', () => ({ trackEvent }))
vi.mock('@/hooks/useMyDevices', () => ({
  useMyDevices: () => ({
    isPending: false,
    devices: [
      { id: 'odin', name: 'AYN Odin 2' },
      { id: 'deck', name: 'Valve Steam Deck' },
    ],
  }),
}))

beforeEach(() => {
  vi.clearAllMocks()
  useUser.mockReturnValue({ isLoaded: true, user: null })
})

function openMenu(role: Role = Role.USER) {
  render(<HeaderMenu />, { wrapper: createApiWrapper({ 'users.me': () => ({ role }) }) })
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
  return within(screen.getByRole('dialog', { name: 'Menu' }))
}

it('marks the section of the current page and offers an account to visitors', () => {
  const menu = openMenu()

  expect(menu.getByRole('link', { name: 'Games' })).toHaveAttribute('aria-current', 'page')
  expect(menu.getByRole('link', { name: 'Reports' })).not.toHaveAttribute('aria-current')
  expect(menu.getByRole('button', { name: 'Sign up' })).toBeInTheDocument()
  expect(menu.queryByRole('link', { name: 'Add Handheld Report' })).not.toBeInTheDocument()
})

it('offers signed-in people a new report', () => {
  useUser.mockReturnValue({ isLoaded: true, user: { id: 'user' } })
  const menu = openMenu()

  expect(menu.getByRole('link', { name: 'Add Handheld Report' })).toHaveAttribute(
    'href',
    '/listings/new',
  )
  expect(menu.getByRole('link', { name: 'Add PC Report' })).toHaveAttribute(
    'href',
    '/pc-listings/new',
  )
  expect(menu.getByRole('link', { name: 'Activity' })).toHaveAttribute('href', '/feed')
  expect(menu.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  expect(menu.queryByRole('button', { name: 'Sign up' })).not.toBeInTheDocument()
  expect(menu.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument()
})

it('leads the team to the admin pages', async () => {
  useUser.mockReturnValue({ isLoaded: true, user: { id: 'moderator' } })
  const menu = openMenu(Role.MODERATOR)

  expect(await menu.findByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin')
})

it('closes and tracks the click when a page is chosen', () => {
  const menu = openMenu()
  const link = menu.getByRole('link', { name: 'Devices' })
  link.addEventListener('click', (event) => event.preventDefault())
  fireEvent.click(link)

  expect(trackEvent).toHaveBeenCalledExactlyOnceWith('navigation_click', {
    menu_item: 'Devices',
    nav_location: 'main_nav',
  })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('names the saved devices', () => {
  const menu = openMenu()

  expect(
    menu.getByRole('button', { name: /^My devices ?AYN Odin 2 and 1 more$/ }),
  ).toBeInTheDocument()
})
