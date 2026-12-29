import { render, screen, waitFor, within } from '@testing-library/react'
import { type ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'
import AdminLayoutClient from './AdminLayoutClient'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/admin/reports',
}))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: { id: 'staff' }, isLoaded: true }),
  Show: ({ when, children }: { when: string; children: ReactNode }) =>
    when === 'signed-in' ? children : null,
  RedirectToSignIn: () => null,
}))

it.each([Role.MODERATOR, Role.ADMIN, Role.SUPER_ADMIN])(
  'shows open flags across all three queues for %s',
  async (role) => {
    const permissions = [
      PERMISSIONS.ACCESS_ADMIN_PANEL,
      PERMISSIONS.VIEW_STATISTICS,
      PERMISSIONS.VIEW_USER_BANS,
    ]
    const stats = () => ({ pending: 0 })
    render(<AdminLayoutClient />, {
      wrapper: createApiWrapper({
        'users.me': () => ({ id: 'staff', role, permissions }),
        'games.stats': stats,
        'listings.stats': stats,
        'pcListings.stats': stats,
        'listingReports.stats': () => ({ pending: 2, underReview: 1, resolved: 5 }),
        'pcListingReports.stats': () => ({ pending: 3, underReview: 2, dismissed: 8 }),
        'userFlags.countOpen': () => 4,
      }),
    })
    const menu = within(await screen.findByTestId('admin-nav'))
    const link = menu.getByRole('link', { name: /^Flagged reports/ })
    expect(link).toHaveAttribute('href', '/admin/reports')
    await waitFor(() => expect(link).toHaveTextContent(/Flagged reports12 waiting$/))
  },
)
