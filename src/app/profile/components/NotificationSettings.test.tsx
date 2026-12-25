import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { NOTIFICATION_SWITCH_GROUPS } from '@/app/profile/notification-switches'
import { NOTIFICATION_PREFERENCE_ITEMS } from '@/features/notifications/shared/notification-types'
import toast from '@/lib/toast'
import { type ApiAnswers, createApiWrapper } from '@/test/api'
import { NotificationType } from '@orm'
import { NotificationSettings } from './NotificationSettings'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const DECISIONS = [
  NotificationType.LISTING_APPROVED,
  NotificationType.LISTING_REJECTED,
  NotificationType.LISTING_DELETED,
]

const save = vi.fn()
let saved: { type: NotificationType; inAppEnabled: boolean }[]

function renderSettings(answers: ApiAnswers = {}) {
  render(<NotificationSettings userId="user-1" />, {
    wrapper: createApiWrapper({
      'notifications.getPreferenceItems': () =>
        NOTIFICATION_PREFERENCE_ITEMS.filter((item) => item.audience !== 'staff'),
      'notifications.getPreferences': () => saved,
      'notifications.bulkUpdatePreferences': save,
      'userPreferences.get': () => ({ devicePreferences: [{}, {}, {}], socPreferences: [{}] }),
      'gameFollows.getGameFollowCount': () => ({
        visibility: 'visible',
        counts: { followedGames: 64 },
      }),
      ...answers,
    }),
  })
}

function pressUndo() {
  vi.mocked(toast.success).mock.lastCall?.[1]?.action?.onClick()
}

beforeEach(() => {
  vi.clearAllMocks()
  saved = []
  save.mockReset().mockReturnValue([])
})

it('has one switch for every type a user can turn off', () => {
  const types = NOTIFICATION_SWITCH_GROUPS.flatMap((group) =>
    group.switches.flatMap((item) => item.types.map(({ type }) => type)),
  )
  expect(types.toSorted()).toEqual(NOTIFICATION_PREFERENCE_ITEMS.map(({ type }) => type).toSorted())
})

it('starts from the defaults and says what the switches are about', async () => {
  renderSettings()
  expect(await screen.findByRole('switch', { name: 'Comments' })).toBeChecked()
  expect(screen.getByRole('switch', { name: 'Not helpful votes' })).not.toBeChecked()
  expect(await screen.findByText('64 games')).toBeInTheDocument()
  expect(screen.getByText('3 devices')).toBeInTheDocument()
  expect(screen.getByText('1 chip')).toBeInTheDocument()
  expect(screen.queryByRole('switch', { name: 'New flagged reports' })).not.toBeInTheDocument()
  expect(save).not.toHaveBeenCalled()
})

it('shows a mix, turns all on with the first press and can go back', async () => {
  saved = [{ type: NotificationType.LISTING_APPROVED, inAppEnabled: false }]
  renderSettings()
  const decisions = await screen.findByRole('checkbox', { name: 'Approved, rejected or deleted' })
  expect(decisions).toBePartiallyChecked()
  expect(decisions).toHaveAccessibleDescription('On for rejected and deleted only')

  fireEvent.click(decisions)
  expect(decisions).toBeChecked()
  await waitFor(() => expect(save).toHaveBeenCalledWith({ types: DECISIONS, inAppEnabled: true }))
  expect(toast.success).toHaveBeenCalledWith(
    'Approved, rejected or deleted: all turned on',
    expect.anything(),
  )

  pressUndo()
  await waitFor(() => expect(decisions).toBePartiallyChecked())
  await waitFor(() =>
    expect(save).toHaveBeenLastCalledWith({ types: [DECISIONS[0]], inAppEnabled: false }),
  )
})

it('turns everything off, and Undo brings the own choice back', async () => {
  renderSettings()
  const all = await screen.findByRole('switch', { name: 'Notifications' })
  fireEvent.click(all)
  expect(all).not.toBeChecked()
  expect(all).toHaveAccessibleDescription('Everything below is off')
  expect(screen.getByRole('switch', { name: 'Comments' })).not.toBeChecked()

  pressUndo()
  await waitFor(() => expect(all).toBeChecked())
  expect(screen.getByRole('switch', { name: 'Comments' })).toBeChecked()
  expect(screen.getByRole('switch', { name: 'Not helpful votes' })).not.toBeChecked()
})

it('puts a switch back when it could not be saved', async () => {
  save.mockImplementation(() => {
    throw new Error('Save failed')
  })
  renderSettings()
  const comments = await screen.findByRole('switch', { name: 'Comments' })
  fireEvent.click(comments)
  expect(comments).not.toBeChecked()
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Save failed'))
  expect(comments).toBeChecked()
})

it.each(['notifications.getPreferenceItems', 'notifications.getPreferences'])(
  'shows an error instead of default switches when %s fails',
  async (path) => {
    renderSettings({
      [path]: () => {
        throw new Error('Timeout')
      },
    })
    expect(
      await screen.findByText('The notification settings could not be loaded'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  },
)
