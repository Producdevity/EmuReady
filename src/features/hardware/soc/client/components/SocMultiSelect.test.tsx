import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import SocMultiSelect from './SocMultiSelect'

const selected = { id: 'a', name: 'Snapdragon 8 Gen 2', manufacturer: 'Qualcomm' }
const other = { id: 'b', name: 'Dimensity 1100', manufacturer: 'MediaTek' }

function Filter() {
  const [value, setValue] = useState([selected.id])
  return (
    <SocMultiSelect
      label="SoCs"
      searchPlaceholder="Search chips"
      value={value}
      onChange={setValue}
    />
  )
}

it('names a selection from the URL and loads the list when it is opened', async () => {
  const loadOptions = vi.fn(() => ({ socs: [selected, other], hasMore: false }))
  render(<Filter />, {
    wrapper: createApiWrapper({
      'socs.options': loadOptions,
      'socs.getByIds': (input) =>
        JSON.stringify(input) === JSON.stringify({ ids: ['a'] })
          ? [selected]
          : new Promise(() => {}),
    }),
  })
  const user = userEvent.setup()
  const field = screen.getByRole('combobox', { name: 'SoCs' })

  expect(await screen.findByText('Snapdragon 8 Gen 2')).toBeInTheDocument()
  expect(field).toHaveTextContent('Qualcomm Snapdragon 8 Gen 2')
  expect(loadOptions).not.toHaveBeenCalled()

  await user.click(field)
  await user.click(await screen.findByRole('option', { name: 'MediaTek Dimensity 1100' }))
  expect(loadOptions).toHaveBeenCalledExactlyOnceWith({ limit: 50, offset: 0 })
  expect(field).toHaveTextContent('Qualcomm Snapdragon 8 Gen 2, MediaTek Dimensity 1100')
})
