import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'
import { AdminOverview } from './AdminOverview'

const page = { total: 0, pages: 0, page: 1, limit: 1 }
const totals = () => ({ total: 7, pending: 0, approved: 0, rejected: 0, active: 7 })
const activity = {
  recentUsers: [],
  recentListings: [],
  recentComments: [],
  recentReports: [],
  recentBans: [],
  permissions: { canSeeUsers: true, canSeeReports: true, canSeeBans: true },
  platformStats: {
    activeReportsCount: 5,
    newUsersCount: 3,
    newUsersChange: 50,
    newListingsCount: 2,
    newListingsChange: -33,
    newPcListingsCount: 1,
    newPcListingsChange: 0,
  },
}
const dashboard = vi.fn<(input: unknown) => unknown>()

function show(permissions: string[]) {
  render(<AdminOverview />, {
    wrapper: createApiWrapper({
      'users.me': () => ({ id: 'viewer', role: Role.MODERATOR, permissions }),
      'activity.dashboard': dashboard,
      'activity.reportsPerDay': () => [],
      'listings.getPending': () => ({
        listings: [{ createdAt: new Date(), author: { id: 'author', name: 'LunaPad' } }],
        pagination: { ...page, total: 4 },
      }),
      'pcListings.getPending': () => ({ pcListings: [], pagination: page }),
      'games.getPendingGames': () => ({ games: [], pagination: page }),
      'listingReports.get': () => ({ reports: [], pagination: page }),
      'pcListingReports.get': () => ({ reports: [], pagination: page }),
      'users.stats': totals,
      'listings.stats': totals,
      'pcListings.stats': totals,
      'games.stats': totals,
      'userBans.stats': totals,
    }),
  })
}

beforeEach(() => {
  dashboard.mockReset().mockReturnValue(activity)
})

describe('AdminOverview', () => {
  it('asks for another period once it is chosen', async () => {
    const user = userEvent.setup()
    show([PERMISSIONS.VIEW_STATISTICS])
    expect(await screen.findByRole('heading', { name: 'New users, 3' })).toBeInTheDocument()
    expect(screen.getByText('5 open report flags')).toBeVisible()
    expect(screen.getByText('+50% compared with the 24 hours before')).toBeInTheDocument()
    expect(
      screen.getByText('Handheld 2 (-33%), PC 1 (0%), compared with the 24 hours before'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: '7 days' }))

    await waitFor(() =>
      expect(dashboard).toHaveBeenLastCalledWith(
        expect.objectContaining({ usersTimeRange: '7d', bansTimeRange: '7d' }),
      ),
    )
  })

  it('shows only the queues and totals the viewer may open', async () => {
    show([])

    expect(await screen.findByRole('link', { name: /Oldest: .*, by LunaPad\./ })).toHaveTextContent(
      'Handheld approvals',
    )
    expect(screen.queryByRole('link', { name: /Game approvals/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Flagged reports/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Totals' })).not.toBeInTheDocument()
  })

  it('offers another attempt when recent activity cannot be loaded', async () => {
    const user = userEvent.setup()
    dashboard.mockImplementationOnce(() => {
      throw new Error('Dashboard temporarily unavailable')
    })
    show([])

    expect(await screen.findByRole('alert')).toHaveTextContent('The server did not respond.')
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: 'New users, 3' })).toBeInTheDocument()
  })
})
