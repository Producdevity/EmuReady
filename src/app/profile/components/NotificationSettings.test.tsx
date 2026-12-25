import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import toast from '@/lib/toast'
import { type ApiAnswers, createApiWrapper } from '@/test/api'
import { NotificationType } from '@orm'
import { NotificationSettings } from './NotificationSettings'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const save = vi.fn()
const types = [NotificationType.LISTING_COMMENT, NotificationType.LISTING_VOTE_DOWN]

function renderSettings(answers: ApiAnswers = {}) {
  render(<NotificationSettings />, {
    wrapper: createApiWrapper({
      'notifications.getPreferenceItems': () =>
        types.map((type) => ({ type, label: `Long label of ${type}`, description: '' })),
      'notifications.getPreferences': () => [],
      'notifications.bulkUpdatePreferences': save,
      ...answers,
    }),
  })
}

beforeEach(() => {
  save.mockReset().mockReturnValue([])
})

it('starts from the defaults and turns everything off at once', async () => {
  renderSettings()
  const comments = await screen.findByRole('switch', { name: 'Comments on my reports' })
  expect(comments).toBeChecked()
  expect(screen.getByRole('switch', { name: 'Not helpful votes on my reports' })).not.toBeChecked()

  const all = screen.getByRole('switch', { name: 'All notifications' })
  expect(all).toBeChecked()
  fireEvent.click(all)
  expect(all).not.toBeChecked()
  expect(comments).not.toBeChecked()
  await waitFor(() => expect(save).toHaveBeenCalledWith({ types, inAppEnabled: false }))
})

it('puts a switch back when it could not be saved', async () => {
  save.mockImplementation(() => {
    throw new Error('Save failed')
  })
  renderSettings()
  const comments = await screen.findByRole('switch', { name: 'Comments on my reports' })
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
