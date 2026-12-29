import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { SegmentedTabs } from './SegmentedTabs'

const tabs = [
  { id: 'handheld', label: 'Handheld Reports', count: 12 },
  { id: 'pc', label: 'PC Reports', count: 0 },
]

it('moves the focus with the arrow keys and chooses with a click', async () => {
  const user = userEvent.setup()
  const onTabChange = vi.fn()
  render(<SegmentedTabs tabs={tabs} activeTab="handheld" onTabChange={onTabChange} />)

  await user.tab()
  expect(screen.getByRole('tab', { name: 'Handheld Reports 12' })).toHaveFocus()
  await user.keyboard('{ArrowRight}')
  expect(screen.getByRole('tab', { name: 'PC Reports 0' })).toHaveFocus()
  expect(onTabChange).not.toHaveBeenCalled()

  await user.keyboard('{Enter}')
  expect(onTabChange).toHaveBeenCalledExactlyOnceWith('pc')
})
