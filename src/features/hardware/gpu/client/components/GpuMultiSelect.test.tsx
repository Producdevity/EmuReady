import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import GpuMultiSelect from './GpuMultiSelect'

const selected = { id: 'a', modelName: 'Radeon RX 7800 XT', brand: { id: 'amd', name: 'AMD' } }
const other = { id: 'b', modelName: 'GeForce RTX 4070', brand: { id: 'nvidia', name: 'NVIDIA' } }

function Filter() {
  const [value, setValue] = useState([selected.id])
  return (
    <GpuMultiSelect
      label="GPUs"
      searchPlaceholder="Search GPUs"
      value={value}
      onChange={setValue}
    />
  )
}

it('names a selection from the URL and loads the list when it is opened', async () => {
  const loadOptions = vi.fn(() => ({ gpus: [selected, other], hasMore: false }))
  render(<Filter />, {
    wrapper: createApiWrapper({
      'gpus.options': loadOptions,
      'gpus.getByIds': (input) =>
        JSON.stringify(input) === JSON.stringify({ ids: ['a'] })
          ? [selected]
          : new Promise(() => {}),
    }),
  })
  const user = userEvent.setup()
  const field = screen.getByRole('combobox', { name: 'GPUs' })

  expect(await screen.findByText('Radeon RX 7800 XT')).toBeInTheDocument()
  expect(field).toHaveTextContent('AMD Radeon RX 7800 XT')
  expect(loadOptions).not.toHaveBeenCalled()

  await user.click(field)
  await user.click(await screen.findByRole('option', { name: 'NVIDIA GeForce RTX 4070' }))
  expect(loadOptions).toHaveBeenCalledExactlyOnceWith({ limit: 50, offset: 0 })
  expect(field).toHaveTextContent('AMD Radeon RX 7800 XT, NVIDIA GeForce RTX 4070')
})
