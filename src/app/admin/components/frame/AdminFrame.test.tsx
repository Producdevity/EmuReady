import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'
import { AdminFrame } from './AdminFrame'

const { redirect, usePathname } = vi.hoisted(() => ({
  redirect: vi.fn<(href: string) => never>((href) => {
    throw new Error(`Redirected to ${href}`)
  }),
  usePathname: vi.fn<() => string>(),
}))
vi.mock('next/navigation', () => ({ redirect, usePathname }))

const pending = { pagination: { total: 3 } }
const stats = () => ({ pending: 7 })

function show(pathname: string, viewer: { role: Role; permissions?: string[] }) {
  usePathname.mockReturnValue(pathname)
  render(
    <AdminFrame viewer={{ id: 'viewer', permissions: [], ...viewer }}>
      <h1>Page content</h1>
    </AdminFrame>,
    {
      wrapper: createApiWrapper({
        'verifiedDevelopers.getMyVerifiedEmulators': () => [{ id: 'eden' }],
        'games.stats': stats,
        'listings.stats': stats,
        'pcListings.stats': stats,
        'listingReports.stats': stats,
        'pcListingReports.stats': stats,
        'listings.getPending': () => pending,
        'pcListings.getPending': () => pending,
      }),
    },
  )
}

beforeEach(() => {
  redirect.mockClear()
})

describe('the admin frame', () => {
  it('shows a page to a person who may open it', () => {
    show('/admin/users', { role: Role.MODERATOR, permissions: [PERMISSIONS.VIEW_USER_BANS] })

    expect(screen.getByRole('heading', { name: 'Page content' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Users' })).toHaveAttribute('aria-current', 'page')
  })

  it('says that a page needs access instead of showing it', () => {
    show('/admin/permission-logs', { role: Role.MODERATOR })

    expect(screen.getByRole('heading', { level: 1, name: 'No access' })).toBeInTheDocument()
    expect(screen.queryByText('Page content')).not.toBeInTheDocument()
  })

  it('sends a developer from the API keys of everyone to their own', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => show('/admin/api-access', { role: Role.DEVELOPER })).toThrow(
      'Redirected to /admin/api-access/developer',
    )
  })

  it('counts only the reports of the own emulators for a developer', async () => {
    show('/admin', { role: Role.DEVELOPER })

    const link = await screen.findByRole('link', { name: /^Handheld approvals/ })
    await waitFor(() => expect(link).toHaveTextContent(/3 waiting$/))
  })
})
