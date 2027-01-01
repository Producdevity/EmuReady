import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/Toaster'
import { SENT_WHEN_PAGE_CLOSES } from '@/lib/request-context'
import { UrlProvider } from '@/test/navigation'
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
  sendAlone: vi.fn(),
  createComment: vi.fn(),
}))

vi.mock('@orm', async () => ({ ...(await vi.importActual<typeof Orm>('@orm')) }))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => mocks.user,
  SignInButton: (props: { children: React.ReactNode }) => props.children,
  SignUpButton: (props: { children: React.ReactNode }) => props.children,
}))
vi.mock('next/navigation', async () => ({
  ...(await import('@/test/navigation')),
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('@/features/human-verification/client', () => ({
  useSubmitWithHumanVerification: () => (submit: () => Promise<unknown>) => submit(),
}))
vi.mock('@/lib/analytics', () => ({ trackEvent: vi.fn() }))
vi.mock('@/lib/api', () => {
  const mutation = (mutateAsync: () => unknown) => ({ useMutation: () => ({ mutateAsync }) })
  return {
    api: {
      useUtils: () => ({
        client: { notifications: { markAllAsRead: { mutate: mocks.sendAlone } } },
        notifications: {
          invalidate: vi.fn(),
          getNotificationStats: { getData: vi.fn(), setData: vi.fn() },
          getUnreadCount: { getData: vi.fn(), setData: vi.fn() },
        },
      }),
      listings: { createComment: mutation(mocks.createComment) },
      pcListings: { createComment: mutation(mocks.createComment) },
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
    details: {
      actor: null,
      actorCount: 0,
      game: null,
      report: null,
      comment: null,
      reason: null,
    },
    ...changes,
  }
}

const notifications = [
  createNotification({}),
  createNotification({ id: 'approved', title: 'Your report was approved', isRead: true }),
]

function renderPage() {
  return render(
    <>
      <NotificationsPage />
      <Toaster />
    </>,
    { wrapper: UrlProvider },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/notifications')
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
  fireEvent.click(screen.getByRole('radio', { name: /^Unread/ }))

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

it('deletes the selected notifications when Undo goes away', async () => {
  const page = renderPage()

  fireEvent.click(screen.getByRole('button', { name: 'Select' }))
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  fireEvent.click(screen.getByRole('button', { name: 'Select all' }))
  expect(screen.getByText('2 selected')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))

  expect(await screen.findByText('2 notifications deleted')).toBeInTheDocument()
  expect(screen.queryByText('2 selected')).not.toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Notifications' })).toHaveFocus()
  expect(mocks.remove).not.toHaveBeenCalled()

  page.unmount()
  await waitFor(() => expect(mocks.remove).toHaveBeenCalledTimes(2))
})

it('brings a deleted notification back without telling the server', async () => {
  const page = renderPage()

  fireEvent.click(screen.getByRole('button', { name: 'Delete "Your report was approved"' }))
  // React listens for the prefixed name in jsdom, which has no AnimationEvent.
  fireEvent(
    screen.getByText('Your report was approved'),
    new Event('webkitAnimationEnd', { bubbles: true }),
  )
  expect(screen.queryByText('Your report was approved')).toBeNull()
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))

  expect(await screen.findByText('Your report was approved')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull())
  page.unmount()
  expect(mocks.remove).not.toHaveBeenCalled()
})

it('sends a pending action while the page is being closed', async () => {
  const page = renderPage()

  fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }))
  expect(await screen.findByText('All notifications marked as read')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Mark "/ })).not.toBeInTheDocument()
  window.dispatchEvent(new Event('pagehide'))

  expect(mocks.sendAlone).toHaveBeenCalledExactlyOnceWith(undefined, SENT_WHEN_PAGE_CLOSES)
  page.unmount()
  expect(mocks.markAllAsRead).not.toHaveBeenCalled()
})

it('shows the newest comment and replies to it in place', async () => {
  mocks.inbox.mockReturnValue({
    data: {
      notifications: [
        createNotification({
          details: {
            actor: { id: 'luna', name: 'LunaPad', profileImage: null },
            actorCount: 3,
            game: null,
            report: {
              type: 'handheld',
              id: 'report-1',
              gameTitle: 'Mario Kart 8 Deluxe',
              hardware: 'AYN Odin 2 Max',
            },
            comment: { id: 'newest', content: 'Did you clear the shader cache first?' },
            reason: null,
          },
        }),
      ],
    },
  })
  renderPage()

  expect(
    screen.getByRole('link', { name: /LunaPad and 2 others commented on your Handheld Report/ }),
  ).toHaveTextContent('Did you clear the shader cache first?')

  fireEvent.click(screen.getByRole('button', { name: 'Reply' }))
  const field = screen.getByRole('textbox', { name: 'Reply to LunaPad' })
  expect(field).toHaveFocus()
  const search = screen.getByRole('searchbox', { name: 'Search notifications' })
  search.focus()
  fireEvent.change(search, { target: { value: 'Mario' } })
  expect(search).toHaveFocus()
  fireEvent.change(field, { target: { value: ' Yes ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Post reply' }))

  expect(await screen.findByText('Your reply was posted.')).toHaveFocus()
  expect(mocks.createComment).toHaveBeenCalledWith(
    expect.objectContaining({ reportId: 'report-1', parentId: 'newest', content: 'Yes' }),
  )
  expect(mocks.markAsRead).toHaveBeenCalledWith({ notificationId: 'comment' })
})

it.each([
  { type: NotificationType.LISTING_VOTE_UP, text: 'found your PC Report helpful' },
  { type: NotificationType.LISTING_VOTE_DOWN, text: 'did not find your PC Report helpful' },
  { type: NotificationType.COMMENT_UPVOTED, text: 'upvoted your comment' },
  { type: NotificationType.LISTING_DEVELOPER_VERIFIED, text: 'verified your PC Report' },
])('names who acted for $type', ({ type, text }) => {
  const details = {
    actor: { id: 'luna', name: 'LunaPad', profileImage: null },
    actorCount: 2,
    game: null,
    report: { type: 'pc' as const, id: 'report-1', gameTitle: 'Hades', hardware: 'Ryzen 7 7840U' },
    comment: null,
    reason: null,
  }
  mocks.inbox.mockReturnValue({
    data: { notifications: [createNotification({ type, details })] },
  })
  renderPage()

  expect(
    screen.getByRole('link', { name: new RegExp(`LunaPad and 1 other ${text}`) }),
  ).toBeInTheDocument()
})

it('offers a new report for a rejected one', () => {
  mocks.inbox.mockReturnValue({
    data: {
      notifications: [
        createNotification({
          type: NotificationType.LISTING_REJECTED,
          details: {
            actor: null,
            actorCount: 0,
            game: {
              id: 'game-1',
              title: 'Hades',
              boxartUrl: null,
              bannerUrl: null,
              imageUrl: null,
            },
            report: { type: 'pc', id: 'report-1', gameTitle: 'Hades', hardware: 'Ryzen 7 7840U' },
            comment: null,
            reason: 'Missing driver version',
          },
        }),
      ],
    },
  })
  renderPage()

  expect(screen.getByText('Missing driver version')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Add a corrected report' })).toHaveAttribute(
    'href',
    '/pc-listings/new?gameId=game-1',
  )
})

it('offers another try when the notifications could not be loaded', () => {
  const refetch = vi.fn()
  mocks.inbox.mockReturnValue({ isLoadingError: true, refetch })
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

it('keeps the kind, the filter and the page in the address', async () => {
  window.history.replaceState(null, '', '/notifications?kind=MODERATION&show=unread&page=3')
  mocks.inbox.mockReturnValue({
    data: { notifications, pagination: { page: 3, pages: 5, total: 90, limit: 20 } },
  })
  renderPage()
  expect(mocks.inbox).toHaveBeenLastCalledWith(
    expect.objectContaining({ category: NotificationCategory.MODERATION, isRead: false, page: 3 }),
    expect.anything(),
  )

  fireEvent.click(screen.getByRole('button', { name: /^People/ }))
  await waitFor(() =>
    expect(mocks.inbox).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: NotificationCategory.SOCIAL, isRead: false, page: 1 }),
      expect.anything(),
    ),
  )
  expect(window.location.search).toBe('?kind=SOCIAL&show=unread')
})

it('shows the last page when the page in the address no longer exists', async () => {
  window.history.replaceState(null, '', '/notifications?page=3')
  mocks.inbox.mockReturnValue({
    data: { notifications: [], pagination: { page: 3, pages: 2, total: 25, limit: 20 } },
  })
  renderPage()
  await waitFor(() => expect(window.location.search).toBe('?page=2'))
})
