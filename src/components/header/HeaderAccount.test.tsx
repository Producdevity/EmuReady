import { fireEvent, render, screen } from '@testing-library/react'
import { type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Role } from '@orm'
import { HeaderAccount } from './HeaderAccount'

const clerk = vi.hoisted(() => ({ useUser: vi.fn() }))
const me = vi.hoisted(() => ({ useQuery: vi.fn() }))
const theme = vi.hoisted(() => ({ resolvedTheme: 'dark', setTheme: vi.fn() }))

vi.mock('@clerk/nextjs', () => ({
  useUser: clerk.useUser,
  SignInButton: (props: { children: ReactNode }) => props.children,
  SignUpButton: (props: { children: ReactNode }) => props.children,
  UserButton: Object.assign((props: { children: ReactNode }) => props.children, {
    MenuItems: (props: { children: ReactNode }) => props.children,
    Link: (props: { href: string; label: string }) => <a href={props.href}>{props.label}</a>,
    Action: (props: { label: string; onClick: () => void }) => (
      <button onClick={props.onClick}>{props.label}</button>
    ),
  }),
}))
vi.mock('next-themes', () => ({ useTheme: () => theme }))
vi.mock('@/lib/api', () => ({ api: { users: { me } } }))
vi.mock('@/components/notifications/NotificationCenter', () => ({ default: () => null }))

function adminLink() {
  return screen.queryByRole('link', { name: 'Admin' })
}

describe('HeaderAccount', () => {
  beforeEach(() => {
    clerk.useUser.mockReset()
    me.useQuery.mockReset()
    theme.setTheme.mockReset()
    me.useQuery.mockReturnValue({ data: undefined })
  })

  it('shows the admin link for the role in the database when the Clerk copy is out of date', () => {
    clerk.useUser.mockReturnValue({ isLoaded: true, user: { publicMetadata: { role: Role.USER } } })
    me.useQuery.mockReturnValue({ data: { role: Role.MODERATOR } })

    render(<HeaderAccount />)

    expect(adminLink()).toBeInTheDocument()
  })

  it('hides the admin link after a demotion the Clerk copy missed', () => {
    clerk.useUser.mockReturnValue({
      isLoaded: true,
      user: { publicMetadata: { role: Role.MODERATOR } },
    })
    me.useQuery.mockReturnValue({ data: { role: Role.USER } })

    render(<HeaderAccount />)

    expect(adminLink()).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument()
  })

  it('does not load the account for a signed-out visitor', () => {
    clerk.useUser.mockReturnValue({ isLoaded: true, user: null })

    render(<HeaderAccount />)

    expect(me.useQuery).toHaveBeenCalledWith(undefined, { enabled: false })
    expect(adminLink()).not.toBeInTheDocument()
  })

  it.each([null, { publicMetadata: {} }])('switches the theme, signed in or not', (user) => {
    clerk.useUser.mockReturnValue({ isLoaded: true, user })

    render(<HeaderAccount />)
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light' }))

    expect(theme.setTheme).toHaveBeenCalledExactlyOnceWith('light')
  })
})
