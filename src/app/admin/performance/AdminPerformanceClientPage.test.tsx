import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'
import AdminPerformanceClientPage from './AdminPerformanceClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

it('shows a rating without a form to people who cannot change it', async () => {
  render(
    <ConfirmDialogProvider>
      <AdminPerformanceClientPage />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'users.me': () => ({
          id: 'viewer',
          role: Role.MODERATOR,
          permissions: [PERMISSIONS.ACCESS_ADMIN_PANEL],
        }),
        'performanceScales.getWithCounts': () => [
          {
            id: 1,
            label: 'Perfect',
            rank: 1,
            description: 'Runs as on the console',
            _count: { listings: 3, pcListings: 1 },
          },
        ],
      }),
    },
  )

  expect(await screen.findByText('You can look at ratings, but not change them.')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Add rating' })).not.toBeInTheDocument()
  expect(screen.queryByRole('textbox', { name: /^Name/ })).not.toBeInTheDocument()
})
