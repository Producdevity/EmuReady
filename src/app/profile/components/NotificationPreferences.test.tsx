import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type RouterOutput } from '@/types/trpc'
import { NotificationType } from '@orm'
import NotificationPreferences from './NotificationPreferences'

type Items = RouterOutput['notifications']['getPreferenceItems']

const bulkUpdate = vi.hoisted(() => vi.fn())
const items = vi.hoisted(() => ({
  query: { data: undefined as Items | undefined, isPending: false, error: null as Error | null },
}))

vi.mock('@/lib/api', () => ({
  api: {
    useUtils: () => ({}),
    notifications: {
      getPreferenceItems: { useQuery: () => items.query },
      updatePreference: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      bulkUpdatePreferences: { useMutation: () => ({ mutate: bulkUpdate, isPending: false }) },
    },
  },
}))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const loaded = { data: [], isPending: false }

beforeEach(() => {
  bulkUpdate.mockReset()
  items.query = {
    data: [
      {
        type: NotificationType.LISTING_COMMENT,
        label: 'Comments on your reports',
        description: 'Someone comments on a report you wrote',
      },
    ],
    isPending: false,
    error: null,
  }
})

describe('NotificationPreferences', () => {
  it('shows the preferences once both queries have loaded', () => {
    render(<NotificationPreferences notificationPreferencesQuery={loaded} />)
    expect(screen.getByText('All Notifications')).toBeInTheDocument()
    expect(screen.getByText('Comments on your reports')).toBeInTheDocument()
  })

  it('names each toggle by its visible label and description', () => {
    render(<NotificationPreferences notificationPreferencesQuery={loaded} />)
    expect(
      screen.getByRole('switch', { name: 'Comments on your reports' }),
    ).toHaveAccessibleDescription('Someone comments on a report you wrote')
  })

  it('turns everything off from the defaults, where some types are already off', () => {
    items.query.data?.push({
      type: NotificationType.LISTING_VOTE_DOWN,
      label: 'Report Downvotes',
      description: 'Someone downvotes a report you wrote',
    })
    render(<NotificationPreferences notificationPreferencesQuery={loaded} />)
    expect(screen.getByRole('switch', { name: 'Comments on your reports' })).toBeChecked()
    expect(screen.getByRole('switch', { name: 'Report Downvotes' })).not.toBeChecked()

    const all = screen.getByRole('switch', { name: 'All Notifications' })
    expect(all).toBeChecked()
    fireEvent.click(all)
    expect(bulkUpdate).toHaveBeenCalledWith({
      types: [NotificationType.LISTING_COMMENT, NotificationType.LISTING_VOTE_DOWN],
      inAppEnabled: false,
    })
  })

  it('shows an error instead of the toggles when the preference items fail to load', () => {
    items.query = { data: undefined, isPending: false, error: new Error('Network down') }
    render(<NotificationPreferences notificationPreferencesQuery={loaded} />)
    expect(
      screen.getByText('Failed to load notification preferences: Network down'),
    ).toBeInTheDocument()
    expect(screen.queryByText('All Notifications')).not.toBeInTheDocument()
  })

  it('shows an error instead of default toggles when the saved preferences fail to load', () => {
    render(
      <NotificationPreferences
        notificationPreferencesQuery={{ isPending: false, error: new Error('Timeout') }}
      />,
    )
    expect(screen.getByText('Failed to load notification preferences: Timeout')).toBeInTheDocument()
    expect(screen.queryByText('All Notifications')).not.toBeInTheDocument()
  })
})
