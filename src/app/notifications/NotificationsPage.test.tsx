import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { NotificationCategory, NotificationType } from '@orm'
import { type NotificationItem } from './notification'
import NotificationsPage from './NotificationsPage'
import type * as Orm from '@orm'

const mocks = vi.hoisted(() => ({
  user: { isLoaded: true, isSignedIn: true },
  inbox: vi.fn(),
  markAsRead: vi.fn(),
  markAllAsRead: vi.fn(),
  remove: vi.fn(),
}))

vi.mock('@orm', async () => ({ ...(await vi.importActual<typeof Orm>('@orm')) }))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => mocks.user,
  SignInButton: (props: { children: React.ReactNode }) => props.children,
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/lib/api', () => {
  const mutation = (mutateAsync: () => unknown) => ({ useMutation: () => ({ mutateAsync }) })
  return {
    api: {
      useUtils: () => ({ notifications: { invalidate: vi.fn() } }),
      notifications: {
        get: { useQuery: mocks.inbox },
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
        markAsRead: mutation(mocks.markAsRead),
        markAllAsRead: mutation(mocks.markAllAsRead),
        delete: mutation(mocks.remove),
      },
    },
  }
})

function createNotification(changes: Partial<NotificationItem>): NotificationItem {
  return {
    id: 'comment',
    type: NotificationType.LISTING_COMMENT,
    category: NotificationCategory.ENGAGEMENT,
    title: 'LunaPad commented on your report',
    message: 'Mario Kart 8 Deluxe',
    actionUrl: '/listings/report-1',
    metadata: null,
    isRead: false,
    createdAt: new Date(),
    ...changes,
  }
}

const notifications = [
  createNotification({}),
  createNotification({ id: 'approved', title: 'Your report was approved', isRead: true }),
]

function renderPage() {
  return render(<NotificationsPage />, { wrapper: ConfirmDialogProvider })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.user = { isLoaded: true, isSignedIn: true }
  mocks.inbox.mockReturnValue({
    data: { notifications, pagination: { page: 1, pages: 1, total: 2, limit: 20 } },
  })
})

it('shows the counts of every kind', () => {
  renderPage()

  const kinds = within(screen.getByRole('region', { name: 'Kinds of notifications' }))
  const labels = kinds.getAllByRole('button').map((button) => button.textContent)
  expect(labels).toEqual([
    'All7',
    'Votes and comments4',
    'New reports0',
    'EmuReady0',
    'Moderation3',
    'People0',
  ])
})

it('links Settings to the notifications part of the profile', () => {
  renderPage()

  expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute(
    'href',
    '/profile?tab=notifications',
  )
})

it('asks the server for one kind and for unread notifications', () => {
  renderPage()

  fireEvent.click(screen.getByRole('button', { name: /^Moderation/ }))
  fireEvent.click(screen.getByRole('radio', { name: 'Unread' }))

  expect(mocks.inbox).toHaveBeenLastCalledWith(
    expect.objectContaining({ category: NotificationCategory.MODERATION, isRead: false, page: 1 }),
    expect.anything(),
  )
})

it('marks an unread notification as read when it is opened', async () => {
  renderPage()

  const unread = screen.getByRole('link', { name: /LunaPad commented/ })
  expect(unread).toHaveAttribute('href', '/listings/report-1')
  fireEvent.click(unread)
  fireEvent.click(screen.getByRole('link', { name: /Your report was approved/ }))

  await waitFor(() =>
    expect(mocks.markAsRead).toHaveBeenCalledExactlyOnceWith({ notificationId: 'comment' }),
  )
})

it('keeps notifications without an address readable', () => {
  mocks.inbox.mockReturnValue({
    data: { notifications: [createNotification({ actionUrl: null, isRead: true })] },
  })
  renderPage()

  expect(screen.getByText('LunaPad commented on your report')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /LunaPad/ })).not.toBeInTheDocument()
})

it('deletes the selected notifications after a confirmation', async () => {
  renderPage()

  fireEvent.click(screen.getByRole('button', { name: 'Select' }))
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  fireEvent.click(screen.getByRole('button', { name: 'Select all' }))
  expect(screen.getByText('2 selected')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = within(await screen.findByRole('alertdialog'))
  expect(mocks.remove).not.toHaveBeenCalled()
  fireEvent.click(dialog.getByRole('button', { name: 'Delete' }))

  await waitFor(() => expect(mocks.remove).toHaveBeenCalledTimes(2))
  expect(screen.queryByText('2 selected')).not.toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Notifications' })).toHaveFocus()
})

it('offers another try when the notifications could not be loaded', () => {
  const refetch = vi.fn()
  mocks.inbox.mockReturnValue({ isError: true, refetch })
  renderPage()

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(refetch).toHaveBeenCalledOnce()
})

it('asks a visitor to sign in without loading anything', () => {
  mocks.user = { isLoaded: true, isSignedIn: false }
  renderPage()

  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  expect(mocks.inbox).not.toHaveBeenCalled()
})
