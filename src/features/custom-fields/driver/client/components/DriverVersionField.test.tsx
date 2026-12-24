import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm, useWatch } from 'react-hook-form'
import { beforeEach, expect, it, vi } from 'vitest'
import {
  type DriverRelease,
  type DriverVersionsPage,
  type SearchDriverVersionsInput,
} from '@/features/custom-fields/driver/shared/driver-version.schemas'
import { createApiWrapper } from '@/test/api'
import DriverVersionField from './DriverVersionField'

const submit = vi.fn()
const search = vi.fn<(input: SearchDriverVersionsInput) => Promise<DriverVersionsPage>>()

const turnip: DriverRelease = {
  label: 'Known Turnip release',
  value: 'Known Turnip release|||known.zip',
}
function page(releases: DriverRelease[]): DriverVersionsPage {
  return {
    releases,
    rateLimited: false,
    hasMore: false,
  }
}

interface Props {
  driver?: string
  required?: boolean
  placeholder?: string
}

function Form(props: Props) {
  const form = useForm({ defaultValues: { driver: props.driver ?? '' } })
  const value = useWatch({ control: form.control, name: 'driver' })
  return (
    <form onSubmit={form.handleSubmit(submit)}>
      <DriverVersionField
        control={form.control}
        fieldName="driver"
        fieldDef={{
          label: 'Graphics Driver',
          isRequired: props.required ?? true,
          placeholder: props.placeholder ?? null,
        }}
        rules={props.required === false ? {} : { required: 'Graphics Driver is required' }}
        errorMessage={form.formState.errors.driver?.message}
        icon={null}
      />
      <button type="submit">Submit</button>
      <output aria-label="Saved driver value">{value}</output>
    </form>
  )
}

function mount(props: Props = {}) {
  render(<Form {...props} />, {
    wrapper: createApiWrapper({
      'driverVersions.search': (input) => search(input as SearchDriverVersionsInput),
    }),
  })
  return userEvent.setup()
}

function getField() {
  return screen.getByRole('combobox', { name: /^Graphics Driver/, hidden: true })
}
function getSearch() {
  return screen.getByPlaceholderText('Search or type a driver...')
}

async function expectSubmitted(user: ReturnType<typeof userEvent.setup>, driver: string) {
  await user.click(screen.getByRole('button', { name: 'Submit' }))
  await waitFor(() => expect(submit).toHaveBeenCalledWith({ driver }, expect.anything()))
}

beforeEach(() => {
  vi.clearAllMocks()
  search.mockReset().mockResolvedValue(page([turnip]))
})

it('submits a listed driver', async () => {
  const user = mount()
  await user.click(getField())
  await user.click(await screen.findByRole('option', { name: 'Known Turnip release' }))
  expect(getField()).toHaveTextContent('Known Turnip release')
  await expectSubmitted(user, turnip.value)
})

it('submits a driver that is not listed', async () => {
  search.mockResolvedValue(page([]))
  const user = mount()
  await user.click(getField())
  await user.keyboard('StevenMXZ Turnip 8xx V15')
  await user.click(screen.getByRole('option', { name: 'Use "StevenMXZ Turnip 8xx V15"' }))
  await expectSubmitted(user, 'StevenMXZ Turnip 8xx V15')
})

it('accepts a typed driver while the list is still loading', async () => {
  search.mockReturnValue(new Promise(() => {}))
  const user = mount()
  await user.click(getField())
  expect(screen.getByRole('option', { name: 'Default System Driver' })).toBeInTheDocument()
  await user.keyboard('Custom GPU driver{Enter}')
  await expectSubmitted(user, 'Custom GPU driver')
})

it('opens a saved custom driver for editing', async () => {
  const user = mount({ driver: 'Old driver' })
  expect(getField()).toHaveTextContent('Old driver')
  await user.click(getField())
  expect(getSearch()).toHaveValue('Old driver')
  await user.keyboard(' v2')
  await user.click(screen.getByRole('option', { name: 'Use "Old driver v2"' }))
  await expectSubmitted(user, 'Old driver v2')
})

it('keeps typed text as it is when it matches the filename of a listed driver', async () => {
  const user = mount({ driver: 'known.zip' })
  await user.click(getField())
  await screen.findByRole('option', { name: 'Known Turnip release' })
  await user.keyboard('{Escape}')
  await expectSubmitted(user, 'known.zip')
})

it('names a saved listed driver without loading the list', () => {
  mount({ driver: turnip.value })
  expect(getField()).toHaveTextContent(/^Known Turnip release$/)
  expect(search).not.toHaveBeenCalled()
})

it('can be cleared', async () => {
  const user = mount({ driver: turnip.value, required: false })
  await user.click(screen.getByRole('button', { name: 'Clear Graphics Driver' }))
  await expectSubmitted(user, '')
})

it('sends the search to the server', async () => {
  const user = mount()
  await user.click(getField())
  await user.keyboard('release known')
  await waitFor(() =>
    expect(search).toHaveBeenLastCalledWith({ search: 'release known', limit: 50, offset: 0 }),
  )
})

it.each([
  ['the rate limit of GitHub', { rateLimited: true }],
  ['another failure', { errorMessage: 'GitHub API said no' }],
])('explains what to do after %s', async (_, problem) => {
  search.mockResolvedValue({ ...page([]), ...problem })
  const user = mount()
  await user.click(getField())
  expect(await screen.findByText(/type its name/)).toBeInTheDocument()
  expect(screen.queryByText(/GitHub API said no/)).not.toBeInTheDocument()
})

it('focuses and describes the field when it is required but empty', async () => {
  const user = mount()
  await user.click(screen.getByRole('button', { name: 'Submit' }))
  const error = await screen.findByText('Graphics Driver is required')
  expect(submit).not.toHaveBeenCalled()
  expect(getField()).toHaveFocus()
  expect(getField()).toHaveAttribute('aria-invalid', 'true')
  expect(getField()).toHaveAttribute('aria-describedby', error.id)
})

it.each([true, false])('announces whether it is required (%s)', (required) => {
  mount({ required })
  expect(getField()).toHaveAttribute('aria-required', String(required))
})

it('uses the placeholder of the custom field', () => {
  mount({ placeholder: 'Driver name and version' })
  expect(getField()).toHaveTextContent('Driver name and version')
})
