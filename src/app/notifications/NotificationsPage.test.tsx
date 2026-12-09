import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NotificationCategory } from '@orm'
import NotificationsPage from './NotificationsPage'
import type * as Orm from '@orm'

vi.mock('@orm', async () => ({ ...(await vi.importActual<typeof Orm>('@orm')) }))

vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ isLoaded: true, isSignedIn: true }),
  SignInButton: () => null,
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/lib/api', () => {
  const mutation = { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) }
  return {
    api: {
      useUtils: () => ({}),
      notifications: {
        get: { useQuery: () => ({ data: { notifications: [], pagination: undefined } }) },
        getNotificationStats: {
          useQuery: () => ({
            data: {
              total: 7,
              unread: 2,
              byCategory: {
                [NotificationCategory.ENGAGEMENT]: 4,
                [NotificationCategory.MODERATION]: 3,
              },
            },
          }),
        },
        markAsRead: mutation,
        markAllAsRead: mutation,
        delete: mutation,
      },
    },
  }
})

it('shows the total on the All card and per-category counts on the others', () => {
  render(<NotificationsPage />)

  function cardText(label: string) {
    return screen.getByText(label, { selector: 'span' }).parentElement?.parentElement?.textContent
  }

  expect(cardText('All')).toBe('All7')
  expect(cardText('Engagement')).toBe('Engagement4')
  expect(cardText('Content')).toBe('Content0')
  expect(cardText('Moderation')).toBe('Moderation3')
})

it('links Settings to the notifications tab of the profile', () => {
  render(<NotificationsPage />)

  expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute(
    'href',
    '/profile?tab=notifications',
  )
})
