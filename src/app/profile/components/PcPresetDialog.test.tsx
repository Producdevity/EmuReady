import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { PcPresetDialog } from './PcPresetDialog'

it('names a missing processor and moves the focus to it', () => {
  const create = vi.fn()
  render(<PcPresetDialog preset={null} onClose={vi.fn()} />, {
    wrapper: createApiWrapper({ 'pcListings.presets.create': create }),
  })

  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Desk PC' } })
  fireEvent.change(screen.getByLabelText('Memory in GB'), { target: { value: '32' } })
  fireEvent.change(screen.getByLabelText('Version'), { target: { value: '11' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save preset' }))

  const processor = screen.getByLabelText('Processor', { selector: 'button' })
  expect(processor).toHaveFocus()
  expect(processor).toHaveAccessibleDescription('Choose a processor')
  expect(create).not.toHaveBeenCalled()
})
