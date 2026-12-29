import { fireEvent, render, screen } from '@testing-library/react'
import { type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Role } from '@orm'
import Navbar from './Navbar'
import type * as Ui from '@/components/ui'

const clerk = vi.hoisted(() => ({ useUser: vi.fn() }))
const me = vi.hoisted(() => ({ useQuery: vi.fn() }))

vi.mock('@clerk/nextjs', () => ({
  useUser: clerk.useUser,
  SignInButton: (props: { children: ReactNode }) => props.children,
  SignUpButton: (props: { children: ReactNode }) => props.children,
  UserButton: () => null,
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('@/lib/api', () => ({ api: { users: { me } } }))
vi.mock('@/components/notifications/NotificationCenter', () => ({ default: () => null }))
vi.mock('@/components/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof Ui>()),
  ThemeToggle: () => null,
}))

function adminLinks() {
  return screen.queryAllByRole('link', { name: 'Admin' })
}

describe('Navbar', () => {
  beforeEach(() => {
    clerk.useUser.mockReset()
    me.useQuery.mockReset()
    me.useQuery.mockReturnValue({ data: undefined })
  })

  it('shows the admin links for the role in the database when the Clerk copy is out of date', () => {
    clerk.useUser.mockReturnValue({ isLoaded: true, user: { publicMetadata: { role: Role.USER } } })
    me.useQuery.mockReturnValue({ data: { role: Role.MODERATOR } })

    render(<Navbar />)

    expect(adminLinks().length).toBeGreaterThan(0)
  })

  it('hides the admin links after a demotion the Clerk copy missed', () => {
    clerk.useUser.mockReturnValue({
      isLoaded: true,
      user: { publicMetadata: { role: Role.MODERATOR } },
    })
    me.useQuery.mockReturnValue({ data: { role: Role.USER } })

    render(<Navbar />)

    expect(adminLinks()).toHaveLength(0)
    expect(screen.getAllByRole('link', { name: 'Profile' }).length).toBeGreaterThan(0)
  })

  it.each([
    ['Handheld', '/listings/new'],
    ['PC', '/pc-listings/new'],
  ])('opens the %s Report form from the mobile menu', (kind, path) => {
    clerk.useUser.mockReturnValue({ isLoaded: true, user: {} })
    me.useQuery.mockReturnValue({ data: { role: Role.AUTHOR } })
    render(<Navbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Open main menu' }))
    expect(screen.getByRole('link', { name: `Create ${kind} Report` })).toHaveAttribute(
      'href',
      path,
    )
  })

  it('does not load the account for a signed-out visitor', () => {
    clerk.useUser.mockReturnValue({ isLoaded: true, user: null })

    render(<Navbar />)

    expect(me.useQuery).toHaveBeenCalledWith(undefined, { enabled: false })
    expect(adminLinks()).toHaveLength(0)
  })
})
