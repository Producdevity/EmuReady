import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import DeviceMultiSelect from './DeviceMultiSelect'

const selected = {
  id: 'a',
  modelName: 'Deck OLED',
  brand: { id: 'valve', name: 'Steam' },
  soc: null,
}
const other = {
  id: 'b',
  modelName: 'Pocket 5',
  brand: { id: 'retroid', name: 'Retroid' },
  soc: { id: 'sd865', name: 'Snapdragon 865', manufacturer: 'Qualcomm' },
}

function Filter() {
  const [value, setValue] = useState([selected.id])
  return (
    <DeviceMultiSelect
      label="Devices"
      searchPlaceholder="Search devices"
      value={value}
      onChange={setValue}
    />
  )
}

it('names a selection from the URL and loads the list when it is opened', async () => {
  const loadOptions = vi.fn(() => ({ devices: [selected, other], hasMore: false }))
  render(<Filter />, {
    wrapper: createApiWrapper({
      'devices.options': loadOptions,
      'devices.getByIds': (input) =>
        JSON.stringify(input) === JSON.stringify({ ids: ['a'] })
          ? [selected]
          : new Promise(() => {}),
    }),
  })
  const user = userEvent.setup()
  const field = screen.getByRole('combobox', { name: 'Devices' })

  expect(await screen.findByText('Deck OLED')).toBeInTheDocument()
  expect(field).toHaveTextContent('Steam Deck OLED')
  expect(loadOptions).not.toHaveBeenCalled()

  await user.click(field)
  const option = await screen.findByRole('option', { name: 'Retroid Pocket 5' })
  expect(option).toHaveAccessibleDescription('Qualcomm Snapdragon 865')
  await user.click(option)
  expect(loadOptions).toHaveBeenCalledExactlyOnceWith({ limit: 50, offset: 0 })
  expect(field).toHaveTextContent('Steam Deck OLED, Retroid Pocket 5')
})
