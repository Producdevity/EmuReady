import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { FlagReportButton } from './FlagReportButton'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn() } }))

const flagHandheld = vi.fn()
const flagPc = vi.fn()

function mount(props: Partial<ComponentProps<typeof FlagReportButton>> = {}) {
  const onSuccess = vi.fn()
  render(
    <FlagReportButton
      reportType="handheld"
      reportId="report-1"
      authorId="author"
      currentUserId="reader"
      onSuccess={onSuccess}
      {...props}
    />,
    {
      wrapper: createApiWrapper({
        'listingReports.create': flagHandheld,
        'pcListingReports.create': flagPc,
      }),
    },
  )
  return { onSuccess, user: userEvent.setup() }
}

function submit() {
  return screen.getByRole('button', { name: 'Submit Report' })
}

beforeEach(() => {
  flagHandheld.mockReset().mockReturnValue({})
  flagPc.mockReset().mockReturnValue({})
})

it.each([
  ['a visitor', null],
  ['the author', 'author'],
])('is not offered to %s', (_, currentUserId) => {
  mount({ currentUserId })
  expect(screen.queryByRole('button', { name: 'Report' })).not.toBeInTheDocument()
})

it.each([
  ['handheld', flagHandheld, { listingId: 'report-1' }],
  ['pc', flagPc, { pcListingId: 'report-1' }],
] as const)('flags a %s report with a reason and details', async (reportType, flag, target) => {
  const { onSuccess, user } = mount({ reportType })
  await user.click(screen.getByRole('button', { name: 'Report' }))
  await user.selectOptions(
    screen.getByRole('combobox', { name: /Reason/ }),
    'Misleading or false information',
  )
  await user.type(screen.getByRole('textbox', { name: /Additional details/ }), ' Wrong device ')
  await user.click(submit())

  await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce())
  expect(flag).toHaveBeenCalledExactlyOnceWith({
    ...target,
    reason: 'MISLEADING_INFORMATION',
    description: 'Wrong device',
  })
  expect(submit).toThrow()
})

it('needs details for "Other"', async () => {
  const { user } = mount()
  await user.click(screen.getByRole('button', { name: 'Report' }))
  await user.selectOptions(screen.getByRole('combobox', { name: /Reason/ }), 'OTHER')
  await user.type(screen.getByRole('textbox', { name: /Additional details/ }), '   ')
  await user.click(submit())
  expect(screen.getByRole('alert')).toHaveTextContent('Please describe the problem')
  expect(flagHandheld).not.toHaveBeenCalled()
})

it('keeps the dialog and the details when the server refuses', async () => {
  flagHandheld.mockImplementation(() => {
    throw new Error('You already reported this.')
  })
  const { onSuccess, user } = mount()
  await user.click(screen.getByRole('button', { name: 'Report' }))
  await user.type(screen.getByRole('textbox', { name: /Additional details/ }), 'Again')
  await user.click(submit())
  expect(await screen.findByRole('alert')).toHaveTextContent('You already reported this.')
  expect(screen.getByRole('textbox', { name: /Additional details/ })).toHaveValue('Again')
  expect(onSuccess).not.toHaveBeenCalled()
})
