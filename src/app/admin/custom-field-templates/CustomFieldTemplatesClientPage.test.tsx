import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { pickChoice } from '@/test/choices'
import { type RouterOutput } from '@/types/trpc'
import { CustomFieldType, Role } from '@orm'
import CustomFieldTemplatesClientPage from './CustomFieldTemplatesClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

type Template = RouterOutput['customFieldTemplates']['get'][number]
type Field = Template['fields'][number]

function field(overrides: Partial<Field> = {}): Field {
  return {
    id: 'field-1',
    name: 'accuracy',
    label: 'Accuracy',
    type: CustomFieldType.TEXT,
    options: null,
    defaultValue: null,
    placeholder: null,
    rangeMin: null,
    rangeMax: null,
    rangeUnit: null,
    rangeDecimals: null,
    isRequired: false,
    categoryName: null,
    categoryOrder: 0,
    displayOrder: 0,
    ...overrides,
  }
}

function range(overrides: Partial<Field> = {}) {
  return field({
    type: CustomFieldType.RANGE,
    defaultValue: 50,
    rangeMin: -100,
    rangeMax: 100,
    rangeDecimals: 2,
    ...overrides,
  })
}

function template(name: string, fields: Field[]): Template {
  return {
    id: `id-${name}`,
    name,
    description: 'What it is for',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    fields,
  }
}

const create = vi.fn<(input: unknown) => unknown>()
const update = vi.fn<(input: unknown) => unknown>()
const duplicate = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/admin/custom-field-templates')
  for (const mutation of [create, update, duplicate]) mutation.mockResolvedValue({ success: true })
})

async function mount(templates: Template[], role: Role = Role.SUPER_ADMIN) {
  const ApiWrapper = createApiWrapper({
    'users.me': vi.fn().mockResolvedValue({ id: 'viewer', role, permissions: [] }),
    'customFieldTemplates.get': vi.fn().mockResolvedValue(templates),
    'customFieldTemplates.create': create,
    'customFieldTemplates.update': update,
    'customFieldTemplates.duplicate': duplicate,
  })
  render(
    <ApiWrapper>
      <ConfirmDialogProvider>
        <CustomFieldTemplatesClientPage />
      </ConfirmDialogProvider>
    </ApiWrapper>,
  )
  if (templates[0]) await screen.findByRole('button', { name: new RegExp(templates[0].name) })
  return userEvent.setup()
}

async function openSetting(name: RegExp) {
  await userEvent.click(await screen.findByRole('button', { name, expanded: false }))
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

describe('template list', () => {
  it.each(['frame', 'framepacing'])('finds a template by its setting: %s', async (search) => {
    await mount([
      template('Performance', [field({ name: 'framepacing', label: 'Frame pacing' })]),
      template('Controls', [field()]),
    ])
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: search } })

    expect(screen.getByRole('button', { name: /Performance/ })).toBeVisible()
    expect(screen.queryByRole('button', { name: /Controls/ })).not.toBeInTheDocument()
  })

  it('says when nothing matches', async () => {
    await mount([template('Performance', [field()])])
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'battery' } })
    expect(screen.getByText('Nothing found')).toBeVisible()
  })

  it('lets an admin read a template but not change it', async () => {
    await mount([template('Performance', [field()])], Role.ADMIN)

    expect(await screen.findByText('Only a Super Admin can change templates.')).toBeVisible()
    expect(screen.getByRole('list', { name: 'Settings' })).toHaveTextContent('Accuracy')
    expect(screen.queryByRole('button', { name: 'Add template' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()
  })
})

describe('template form', () => {
  it('saves settings, groups and places unchanged and an emptied meaning as none', async () => {
    const fields = [
      range({
        defaultValue: 1.5,
        rangeMin: 0.25,
        rangeMax: 4,
        rangeUnit: 'x',
        categoryName: 'Graphics',
        categoryOrder: 3,
      }),
      field({
        id: 'driver',
        name: 'driver',
        label: 'Driver',
        defaultValue: 'custom',
        placeholder: 'Enter a driver',
        categoryName: 'Graphics',
        categoryOrder: 4,
        displayOrder: 1,
      }),
    ]
    await mount([template('Graphics', fields)])
    await screen.findByLabelText('Name')
    type('Meaning, optional', '')
    save()

    await waitFor(() => expect(update).toHaveBeenCalledOnce())
    expect(update).toHaveBeenCalledWith({
      id: 'id-Graphics',
      name: 'Graphics',
      description: null,
      fields: fields.map(({ id: _id, ...rest }) => ({ ...rest, options: [] })),
    })
  })

  it.each([
    { label: 'Lowest', steps: ['-1', '-1000'], defaultValue: -50 },
    { label: 'Highest', steps: ['1', '1000'], defaultValue: 50 },
  ])('keeps the default while $label is typed', async ({ label, steps, defaultValue }) => {
    await mount([template('Graphics', [range({ defaultValue })])])
    await openSetting(/^Accuracy/)
    for (const step of steps) type(label, step)
    expect(screen.getByLabelText('Default')).toHaveValue(defaultValue)
    save()

    await waitFor(() => expect(update).toHaveBeenCalledOnce())
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ fields: [expect.objectContaining({ defaultValue })] }),
    )
  })

  it.each([
    { value: '', expected: null },
    { value: '5', expected: 5 },
  ])('asks to repair a default outside the range: "$value"', async ({ value, expected }) => {
    await mount([template('Graphics', [range()])])
    await openSetting(/^Accuracy/)
    type('Highest', '10')
    save()
    expect(await screen.findByLabelText('Default')).toHaveAccessibleDescription(
      'The default must be a number within the range.',
    )
    expect(update).not.toHaveBeenCalled()

    type('Default', value)
    save()
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ fields: [expect.objectContaining({ defaultValue: expected })] }),
      ),
    )
  })

  it('asks for a missing end of a range instead of inventing one', async () => {
    await mount([template('Graphics', [range({ defaultValue: null, rangeMin: null })])])
    await openSetting(/^Accuracy/)
    expect(screen.getByLabelText('Lowest')).toHaveValue(null)
    save()
    expect(await screen.findByLabelText('Lowest')).toBeInvalid()
    expect(update).not.toHaveBeenCalled()
  })

  it('loads a range default stored as text as a number', async () => {
    await mount([template('Graphics', [range({ defaultValue: '1.5' })])])
    await openSetting(/^Accuracy/)
    expect(screen.getByLabelText('Default')).toHaveValue(1.5)
  })

  it.each(['change', 'remove'])('forgets a default whose value is gone: %s', async (operation) => {
    const user = await mount([
      template('Graphics', [
        field({
          type: CustomFieldType.SELECT,
          defaultValue: 'quality',
          options: [
            { value: 'quality', label: 'Quality' },
            { value: 'fast', label: 'Fast' },
          ],
        }),
      ]),
    ])
    await openSetting(/^Accuracy/)
    expect(screen.getByLabelText('Default')).toHaveTextContent('Quality')
    if (operation === 'change') type('Value 1', 'balanced')
    else await user.click(screen.getByRole('button', { name: 'Remove Quality' }))
    expect(screen.getByLabelText('Default')).not.toHaveTextContent('Quality')
  })

  it('adds a template with a range that ends at zero', async () => {
    const user = await mount([])
    await user.click(await screen.findByRole('button', { name: 'Add template' }))
    const form = await screen.findByRole('form', { name: 'Add template' })
    type('Name', 'Cycles')
    await user.click(within(form).getByRole('button', { name: 'Add setting' }))
    type('Label', 'CPU cycles')
    pickChoice(screen.getByLabelText('Type'), 'Range')
    type('Lowest', '-3')
    type('Highest', '0')
    await user.click(within(form).getByRole('button', { name: 'Add template' }))

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Cycles',
          fields: [
            expect.objectContaining({
              name: 'cpu_cycles',
              rangeMin: -3,
              rangeMax: 0,
              defaultValue: null,
            }),
          ],
        }),
      ),
    )
  })

  it('needs at least one setting', async () => {
    const user = await mount([template('Graphics', [field()])])
    await openSetting(/^Accuracy/)
    await user.click(screen.getByRole('button', { name: 'Remove setting' }))
    save()
    expect(await screen.findByRole('alert')).toHaveTextContent('Add at least one setting.')
    expect(update).not.toHaveBeenCalled()
  })

  it('copies a template', async () => {
    const user = await mount([template('Graphics', [field()])])
    await user.click(await screen.findByRole('button', { name: 'Copy template' }))
    await waitFor(() => expect(duplicate).toHaveBeenCalledWith({ id: 'id-Graphics' }))
  })
})
