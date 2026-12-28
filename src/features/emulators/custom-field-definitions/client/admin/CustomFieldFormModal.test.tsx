import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { type CustomFieldOutput } from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import {
  CATEGORY_ID,
  customField,
  customFieldInput,
  EMULATOR_ID,
  FIELD_ID,
} from '@/features/emulators/custom-field-definitions/tests/fixtures'
import { createApiWrapper } from '@/test/api'
import { CustomFieldType } from '@orm'
import { CustomFieldFormModal } from './CustomFieldFormModal'

function renderForm(
  field: CustomFieldOutput | null,
  save = vi.fn().mockResolvedValue({ success: true }),
) {
  const onClose = vi.fn()
  render(
    <CustomFieldFormModal
      emulatorId={EMULATOR_ID}
      field={field}
      categories={[{ id: CATEGORY_ID, name: 'Graphics' }]}
      onClose={onClose}
    />,
    {
      wrapper: createApiWrapper({
        'customFieldDefinitions.create': save,
        'customFieldDefinitions.update': save,
      }),
    },
  )
  return { user: userEvent.setup(), save, onClose }
}

it('opens a field with its saved values and keeps them on save', async () => {
  const { user, save, onClose } = renderForm(customField())
  expect(screen.getByRole('textbox', { name: 'Label' })).toHaveValue('Resolution')
  expect(screen.getByRole('spinbutton', { name: 'Minimum' })).toHaveValue(0)
  expect(screen.getByRole('spinbutton', { name: 'Default Value (Optional)' })).toHaveValue(50)

  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(save).toHaveBeenCalledWith({ id: FIELD_ID, ...customFieldInput() })
})

it('creates a dropdown and names it after its label', async () => {
  const { user, save } = renderForm(null)

  await user.type(screen.getByRole('textbox', { name: 'Label' }), 'GPU Driver (Turnip)')
  expect(screen.getByRole('textbox', { name: 'Internal Name' })).toHaveValue('gpu_driver_turnip')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Type' }), 'Dropdown')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Category' }), 'Graphics')
  await user.click(screen.getByRole('button', { name: 'Add Option' }))
  await user.type(screen.getByRole('textbox', { name: 'Option 1 value' }), 'turnip')
  await user.type(screen.getByRole('textbox', { name: 'Option 1 label' }), 'Turnip')
  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Default Value (Optional)' }),
    'Turnip',
  )
  await user.click(screen.getByRole('button', { name: 'Create Field' }))

  await waitFor(() =>
    expect(save).toHaveBeenCalledWith({
      emulatorId: EMULATOR_ID,
      name: 'gpu_driver_turnip',
      label: 'GPU Driver (Turnip)',
      type: CustomFieldType.SELECT,
      categoryId: CATEGORY_ID,
      options: [{ value: 'turnip', label: 'Turnip' }],
      defaultValue: 'turnip',
      placeholder: null,
      rangeMin: null,
      rangeMax: null,
      rangeUnit: null,
      rangeDecimals: null,
      isRequired: false,
    }),
  )
})

it('keeps an internal name that was typed by hand', async () => {
  const { user } = renderForm(null)
  const name = screen.getByRole('textbox', { name: 'Internal Name' })

  await user.type(name, 'driver')
  await user.type(screen.getByRole('textbox', { name: 'Label' }), 'Driver Version')

  expect(name).toHaveValue('driver')
})

it('shows what is missing and saves nothing', async () => {
  const { user, save } = renderForm(null)
  await user.selectOptions(screen.getByRole('combobox', { name: 'Type' }), 'Dropdown')

  await user.click(screen.getByRole('button', { name: 'Create Field' }))

  expect(await screen.findByText('Enter a label.')).toBeVisible()
  expect(screen.getByRole('textbox', { name: 'Label' })).toHaveAccessibleDescription(
    'Enter a label.',
  )
  expect(screen.getByRole('textbox', { name: 'Internal Name' })).toHaveAccessibleDescription(
    'Enter a name.',
  )
  expect(screen.getByRole('alert')).toHaveTextContent('Add at least one option.')
  expect(save).not.toHaveBeenCalled()
})

it('keeps the form open and shows why the server refused', async () => {
  const reason = 'You can\'t narrow the range of "Resolution" because 3 reports already use it.'
  const { user, onClose } = renderForm(customField(), vi.fn().mockRejectedValue(new Error(reason)))

  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(reason)
  expect(onClose).not.toHaveBeenCalled()

  await user.type(screen.getByRole('spinbutton', { name: 'Maximum' }), '0')

  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
