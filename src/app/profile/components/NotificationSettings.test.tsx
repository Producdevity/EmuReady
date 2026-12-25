import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { NOTIFICATION_SWITCH_GROUPS } from '@/app/profile/notification-switches'
import { NOTIFICATION_PREFERENCE_ITEMS } from '@/features/notifications/shared/notification-types'
import toast from '@/lib/toast'
import { type ApiAnswers, createApiWrapper } from '@/test/api'
import { NotificationType } from '@orm'
import { NotificationSettings } from './NotificationSettings'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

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
    group.switches.map(({ type }) => type),
  )
  expect(types.toSorted()).toEqual(NOTIFICATION_PREFERENCE_ITEMS.map(({ type }) => type).toSorted())
})

it('starts from the defaults and says what the switches are about', async () => {
  renderSettings()
  expect(await screen.findByRole('switch', { name: 'Comments' })).toBeChecked()
  expect(screen.getByRole('switch', { name: 'Not helpful votes' })).not.toBeChecked()
  expect(await screen.findAllByText('64 games')).toHaveLength(2)
  expect(screen.getByText('3 devices')).toBeInTheDocument()
  expect(screen.getByText('1 chip')).toBeInTheDocument()
  expect(screen.queryByRole('switch', { name: 'New flagged reports' })).not.toBeInTheDocument()
  expect(save).not.toHaveBeenCalled()
})

it('changes only the type of the switch that is pressed', async () => {
  saved = [{ type: NotificationType.LISTING_APPROVED, inAppEnabled: false }]
  renderSettings()
  const rejected = await screen.findByRole('switch', { name: 'Rejected' })
  fireEvent.click(rejected)
  expect(rejected).not.toBeChecked()
  expect(screen.getByRole('switch', { name: 'Approved' })).not.toBeChecked()
  expect(screen.getByRole('switch', { name: 'Deleted by a moderator' })).toBeChecked()
  await waitFor(() => expect(save).toHaveBeenCalledOnce())
  expect(save).toHaveBeenCalledWith({
    types: [NotificationType.LISTING_REJECTED],
    inAppEnabled: false,
  })
})

it.each([
  { name: 'Turn all on', isOn: true },
  { name: 'Turn all off', isOn: false },
])('$name changes every switch, and Undo brings the own choice back', async ({ name, isOn }) => {
  renderSettings()
  const button = await screen.findByRole('button', { name })
  const switches = screen.getAllByRole('switch')
  const choice = switches.map((item) => item.ariaChecked)
  expect(new Set(choice)).toEqual(new Set(['true', 'false']))

  fireEvent.click(button)
  for (const item of switches) expect(item).toHaveAttribute('aria-checked', String(isOn))

  act(pressUndo)
  expect(switches.map((item) => item.ariaChecked)).toEqual(choice)
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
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
