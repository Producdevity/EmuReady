import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import CpuMultiSelect from './CpuMultiSelect'

const selected = { id: 'a', modelName: 'Ryzen 7 7800X3D', brand: { id: 'amd', name: 'AMD' } }
const other = { id: 'b', modelName: 'Core i7-12700K', brand: { id: 'intel', name: 'Intel' } }

function Filter() {
  const [value, setValue] = useState([selected.id])
  return (
    <CpuMultiSelect
      label="CPUs"
      searchPlaceholder="Search CPUs"
      value={value}
      onChange={setValue}
    />
  )
}

it('names a selection from the URL and loads the list when it is opened', async () => {
  const loadOptions = vi.fn(() => ({ cpus: [selected, other], hasMore: false }))
  render(<Filter />, {
    wrapper: createApiWrapper({
      'cpus.options': loadOptions,
      'cpus.getByIds': (input) =>
        JSON.stringify(input) === JSON.stringify({ ids: ['a'] })
          ? [selected]
          : new Promise(() => {}),
    }),
  })
  const user = userEvent.setup()
  const field = screen.getByRole('combobox', { name: 'CPUs' })

  expect(await screen.findByText('Ryzen 7 7800X3D')).toBeInTheDocument()
  expect(field).toHaveTextContent('AMD Ryzen 7 7800X3D')
  expect(loadOptions).not.toHaveBeenCalled()

  await user.click(field)
  await user.click(await screen.findByRole('option', { name: 'Intel Core i7-12700K' }))
  expect(loadOptions).toHaveBeenCalledExactlyOnceWith({ limit: 50, offset: 0 })
  expect(field).toHaveTextContent('AMD Ryzen 7 7800X3D, Intel Core i7-12700K')
})
