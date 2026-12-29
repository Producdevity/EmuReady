import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import {
  CATEGORY_ID,
  customField,
  customFieldInput,
  EMULATOR_ID,
  FIELD_ID,
} from '@/features/emulators/custom-field-definitions/tests/fixtures'
import { createApiWrapper } from '@/test/api'
import { pickChoice } from '@/test/choices'
import { PERMISSIONS } from '@/utils/permission-system'
import { CustomFieldType, Role } from '@orm'
import EmulatorCustomFieldsClientPage from './EmulatorCustomFieldsClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('@/lib/toast', () => ({ default: toast }))

const create = vi.fn<(input: unknown) => unknown>()
const update = vi.fn<(input: unknown) => unknown>()
const remove = vi.fn<(input: unknown) => unknown>()
const deleteGroup = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/')
  for (const mutation of [create, update, remove, deleteGroup]) {
    mutation.mockResolvedValue({ success: true })
  }
})

function mount(options: { role?: Role; developerIds?: string[] } = {}) {
  const createdAt = new Date('2026-01-01T00:00:00Z')
  const ApiWrapper = createApiWrapper({
    'users.me': vi.fn().mockResolvedValue({
      id: 'viewer',
      role: options.role ?? Role.ADMIN,
      permissions: [PERMISSIONS.MANAGE_CUSTOM_FIELDS],
    }),
    'emulators.byId': vi.fn().mockResolvedValue({
      id: EMULATOR_ID,
      name: 'Eden',
      verifiedDevelopers: (options.developerIds ?? []).map((userId) => ({ userId })),
    }),
    'customFieldDefinitions.getByEmulator': vi
      .fn()
      .mockResolvedValue([customField({ categoryId: CATEGORY_ID })]),
    'customFieldCategories.getByEmulator': vi.fn().mockResolvedValue([
      {
        id: CATEGORY_ID,
        emulatorId: EMULATOR_ID,
        name: 'Graphics',
        displayOrder: 0,
        createdAt,
        updatedAt: createdAt,
        fields: [],
      },
    ]),
    'customFieldDefinitions.create': create,
    'customFieldDefinitions.update': update,
    'customFieldDefinitions.delete': remove,
    'customFieldCategories.delete': deleteGroup,
  })
  render(
    <ApiWrapper>
      <ConfirmDialogProvider>
        <EmulatorCustomFieldsClientPage emulatorId={EMULATOR_ID} />
      </ConfirmDialogProvider>
    </ApiWrapper>,
  )
  return userEvent.setup()
}

describe('access', () => {
  it('refuses a developer of another emulator', async () => {
    mount({ role: Role.DEVELOPER, developerIds: ['someone-else'] })
    expect(await screen.findByText('You cannot open this page')).toBeVisible()
  })

  it('lets a verified developer in, without the templates', async () => {
    mount({ role: Role.DEVELOPER, developerIds: ['viewer'] })
    expect(await screen.findByRole('heading', { name: 'Eden settings' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Use templates' })).not.toBeInTheDocument()
  })
})

describe('setting form', () => {
  it('saves an unchanged setting as it was', async () => {
    const user = mount()
    expect(await screen.findByLabelText('Label')).toHaveValue('Resolution')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({
        id: FIELD_ID,
        ...customFieldInput(),
        categoryId: CATEGORY_ID,
      }),
    )
  })

  it('adds a list to the group it was started from and names it after its label', async () => {
    const user = mount()
    await user.click(await screen.findByRole('button', { name: 'Actions for group Graphics' }))
    const menu = await screen.findByRole('dialog', { name: 'Actions for group Graphics' })
    await user.click(within(menu).getByRole('button', { name: 'Add setting' }))
    const form = await screen.findByRole('form', { name: 'Add setting' })
    await user.type(screen.getByLabelText('Label'), 'GPU Driver (Turnip)')
    expect(screen.getByLabelText('Internal name')).toHaveValue('gpu_driver_turnip')
    pickChoice(screen.getByLabelText('Type'), 'List')
    await user.click(screen.getByRole('button', { name: 'Add value' }))
    await user.type(screen.getByLabelText('Value 1'), 'turnip')
    await user.type(screen.getByLabelText('Label 1'), 'Turnip')
    pickChoice(screen.getByLabelText('Default'), 'Turnip')
    await user.click(within(form).getByRole('button', { name: 'Add setting' }))

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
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

  it('keeps an internal name that was typed by hand and says what is missing', async () => {
    const user = mount()
    await user.click(await screen.findByRole('button', { name: 'Add setting' }))
    const form = await screen.findByRole('form', { name: 'Add setting' })
    pickChoice(screen.getByLabelText('Type'), 'List')
    await user.click(within(form).getByRole('button', { name: 'Add setting' }))
    expect(screen.getByLabelText('Label')).toHaveAccessibleDescription('Enter a label.')
    expect(screen.getByRole('alert')).toHaveTextContent('Add at least one option.')
    expect(create).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Internal name'), 'driver')
    await user.type(screen.getByLabelText('Label'), 'Driver Version')
    expect(screen.getByLabelText('Internal name')).toHaveValue('driver')
  })

  it('keeps the form and says why the server refused', async () => {
    update.mockRejectedValue(new Error('3 reports already use it.'))
    const user = mount()
    await user.click(await screen.findByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('3 reports already use it.')
    expect(screen.getByLabelText('Label')).toHaveValue('Resolution')
  })

  it('deletes a setting after a question', async () => {
    const user = mount()
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Resolution?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete setting' }))
    await waitFor(() => expect(remove).toHaveBeenCalledWith({ id: FIELD_ID }))
  })
})

it('says what happens to the settings of a deleted group', async () => {
  const user = mount()
  await user.click(await screen.findByRole('button', { name: 'Actions for group Graphics' }))
  await user.click(await screen.findByRole('button', { name: 'Delete group' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Delete the group Graphics?' })
  expect(dialog).toHaveTextContent('The setting in it stays, without a group.')
  await user.click(within(dialog).getByRole('button', { name: 'Delete group' }))
  await waitFor(() => expect(deleteGroup).toHaveBeenCalledWith({ id: CATEGORY_ID }))
})
