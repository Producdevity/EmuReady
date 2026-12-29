import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { pickChoice } from '@/test/choices'
import { FlagReportDialog } from './FlagReportDialog'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn() } }))

const flagHandheld = vi.fn()
const flagPc = vi.fn()

function mount(props: Partial<ComponentProps<typeof FlagReportDialog>> = {}) {
  const onSuccess = vi.fn()
  render(
    <FlagReportDialog
      reportType="handheld"
      reportId="report-1"
      onClose={vi.fn()}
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
  return screen.getByRole('button', { name: 'Flag report' })
}

beforeEach(() => {
  flagHandheld.mockReset().mockReturnValue({})
  flagPc.mockReset().mockReturnValue({})
})

it.each([
  ['handheld', flagHandheld],
  ['pc', flagPc],
] as const)('flags a %s report with a reason and details', async (reportType, flag) => {
  const { onSuccess, user } = mount({ reportType })
  pickChoice(screen.getByRole('combobox', { name: /Reason/ }), 'Misleading or false information')
  await user.type(screen.getByRole('textbox', { name: /Additional details/ }), ' Wrong device ')
  await user.click(submit())

  await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce())
  expect(flag).toHaveBeenCalledExactlyOnceWith({
    reportId: 'report-1',
    reason: 'MISLEADING_INFORMATION',
    description: 'Wrong device',
  })
})

it('needs details for "Other"', async () => {
  const { user } = mount()
  pickChoice(screen.getByRole('combobox', { name: /Reason/ }), 'Other (please specify)')
  await user.type(screen.getByRole('textbox', { name: /Additional details/ }), '   ')
  await user.click(submit())
  const details = screen.getByRole('textbox', { name: 'Additional details (required)' })
  expect(details).toHaveFocus()
  expect(details).toBeInvalid()
  expect(details).toHaveAccessibleDescription(/Please describe the problem/)
  expect(flagHandheld).not.toHaveBeenCalled()
})

it('keeps the dialog and the details when the server refuses', async () => {
  flagHandheld.mockImplementation(() => {
    throw new Error('You already reported this.')
  })
  const { onSuccess, user } = mount()
  await user.type(screen.getByRole('textbox', { name: /Additional details/ }), 'Again')
  await user.click(submit())
  expect(await screen.findByRole('alert')).toHaveTextContent('You already reported this.')
  expect(screen.getByRole('textbox', { name: /Additional details/ })).toHaveValue('Again')
  expect(onSuccess).not.toHaveBeenCalled()
})
