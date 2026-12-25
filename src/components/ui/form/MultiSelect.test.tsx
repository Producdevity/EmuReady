import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockListEnd } from '@/test/list-end'
import { type SelectOption } from './combobox/types'
import { MultiSelect } from './MultiSelect'

const devices: SelectOption[] = [
  { id: '1', name: 'Retroid Pocket 5', badgeName: 'Pocket 5' },
  { id: '2', name: 'AYN Odin 2', badgeName: 'Odin 2' },
  { id: '3', name: 'Steam Deck' },
]

type MultiSelectProps = ComponentProps<typeof MultiSelect<SelectOption>>

function Harness(props: Partial<MultiSelectProps>) {
  const [value, setValue] = useState(props.value ?? [])
  return (
    <MultiSelect
      label="Devices"
      searchPlaceholder="Search devices"
      options={devices}
      {...props}
      value={value}
      onChange={(values, options) => {
        setValue(values)
        props.onChange?.(values, options)
      }}
    />
  )
}

function mount(props: Partial<MultiSelectProps> = {}) {
  const onChange = vi.fn()
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Harness onChange={onChange} {...props} />
      <Harness label="Systems" options={[{ id: 'switch', name: 'Nintendo Switch' }]} />
    </QueryClientProvider>,
  )
  return { onChange, user: userEvent.setup() }
}

function getField() {
  return screen.getByRole('combobox', { name: 'Devices', hidden: true })
}
function getOptionNames() {
  return screen.queryAllByRole('option').map((option) => option.textContent)
}
function getBadges() {
  return within(screen.getByRole('list', { name: 'Selected Devices' }))
    .getAllByRole('listitem')
    .map((badge) => badge.textContent)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('MultiSelect field', () => {
  it('shows its label and placeholder', () => {
    mount()
    expect(getField()).toHaveTextContent('Select Devices')
    expect(screen.queryByRole('list', { name: 'Selected Devices' })).not.toBeInTheDocument()
  })

  it('shows the choices in the order of the value, with short names on the badges', () => {
    mount({ value: ['2', '1'] })
    expect(getField()).toHaveTextContent('AYN Odin 2, Retroid Pocket 5')
    expect(getBadges()).toEqual(['Odin 2', 'Pocket 5'])
  })

  it('counts the choices that do not fit', () => {
    mount({ value: ['1', '2', '3'], maxDisplayed: 1 })
    expect(getField()).toHaveTextContent('Retroid Pocket 5 (+2 more)')
  })

  it('removes one choice from its badge', async () => {
    const { onChange, user } = mount({ value: ['1', '2'] })
    await user.click(screen.getByRole('button', { name: 'Remove Retroid Pocket 5' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith(['2'], [devices[1]])
  })

  it('cannot remove a choice when disabled', () => {
    mount({ value: ['1'], disabled: true })
    expect(screen.getByRole('button', { name: 'Remove Retroid Pocket 5' })).toBeDisabled()
  })

  it('clears everything from the field', async () => {
    const { onChange, user } = mount({ value: ['1', '2'] })
    await user.click(screen.getByRole('button', { name: 'Clear Devices' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith([], [])
    expect(getField()).toHaveTextContent('Select Devices')
    expect(getField()).toHaveFocus()
  })
})

describe('MultiSelect list', () => {
  it('stays open while several options are picked', async () => {
    const { onChange, user } = mount()
    await user.click(getField())
    expect(screen.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true')
    await user.click(screen.getByRole('option', { name: 'AYN Odin 2' }))
    await user.click(screen.getByRole('option', { name: 'Steam Deck' }))
    expect(onChange).toHaveBeenLastCalledWith(['2', '3'], [devices[1], devices[2]])
    expect(screen.getByRole('option', { name: 'Steam Deck' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await user.click(screen.getByRole('option', { name: 'AYN Odin 2' }))
    expect(onChange).toHaveBeenLastCalledWith(['3'], [devices[2]])
  })

  it('picks with the keyboard and keeps the focus in the search', async () => {
    const { onChange, user } = mount()
    await user.click(getField())
    await user.keyboard('odin{Enter}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith(['2'], [devices[1]])
    expect(screen.getByPlaceholderText('Search devices')).toHaveFocus()
  })

  it('starts with the selected options, which do not move while picking', async () => {
    const { user } = mount({ value: ['3'] })
    await user.click(getField())
    const order = ['Steam Deck', 'Retroid Pocket 5', 'AYN Odin 2']
    expect(getOptionNames()).toEqual(order)
    await user.click(screen.getByRole('option', { name: 'AYN Odin 2' }))
    await user.click(screen.getByRole('option', { name: 'Steam Deck' }))
    expect(getOptionNames()).toEqual(order)
  })

  it('clears everything from the list and keeps it open', async () => {
    const { onChange, user } = mount({ value: ['1', '2'] })
    await user.click(getField())
    await user.click(screen.getByRole('button', { name: 'Clear all (2)' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith([], [])
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear all (0)' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Done' })).toHaveFocus()
  })

  it.each(['Done', 'Escape'] as const)('closes with %s and forgets the search', async (way) => {
    const { user } = mount()
    await user.click(getField())
    await user.keyboard('odin')
    if (way === 'Done') await user.click(screen.getByRole('button', { name: 'Done' }))
    else await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(getField()).toHaveFocus()
    await user.click(getField())
    expect(getOptionNames()).toHaveLength(3)
  })

  it('opens another field with the click that closes this one', async () => {
    const { user } = mount()
    await user.click(getField())
    await user.click(screen.getByRole('combobox', { name: 'Systems' }))
    expect(screen.getByRole('listbox')).toHaveAccessibleName('Systems')
  })
})

describe('MultiSelect with a server list', () => {
  const remote = (count: number) => {
    const loadPage = vi.fn(async ({ offset }: { offset: number }) => ({
      options: Array.from({ length: Math.min(50, count - offset) }, (_, index) => ({
        id: `cpu-${offset + index}`,
        name: `CPU ${offset + index}`,
      })),
      hasMore: offset + 50 < count,
    }))
    return { loadPage, options: { queryKey: ['cpus'], loadPage } }
  }

  it('loads nothing until it is opened and names the choices it was given', () => {
    const { loadPage, options } = remote(10)
    mount({
      options,
      value: ['cpu-900', 'cpu-5'],
      selectedOptions: [
        { id: 'cpu-5', name: 'Ryzen 5' },
        { id: 'cpu-900', name: 'Core i9' },
      ],
    })
    expect(getBadges()).toEqual(['Core i9', 'Ryzen 5'])
    expect(loadPage).not.toHaveBeenCalled()
  })

  it('keeps the choices from earlier pages when more are picked', async () => {
    const listEnd = mockListEnd()
    const { options } = remote(60)
    const { onChange, user } = mount({ options })
    await user.click(getField())
    await user.click(await screen.findByRole('option', { name: 'CPU 3' }))
    await listEnd.reach()
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(60))
    await user.click(screen.getByRole('option', { name: 'CPU 55' }))
    expect(onChange).toHaveBeenLastCalledWith(
      ['cpu-3', 'cpu-55'],
      [
        { id: 'cpu-3', name: 'CPU 3' },
        { id: 'cpu-55', name: 'CPU 55' },
      ],
    )
    expect(getBadges()).toEqual(['CPU 3', 'CPU 55'])
  })

  it('shows names that load late at the top and keeps the active option', async () => {
    const { options } = remote(10)
    const onChange = vi.fn()
    const view = (selectedOptions: SelectOption[]) => (
      <QueryClientProvider client={queryClient}>
        <MultiSelect
          label="Devices"
          searchPlaceholder="Search devices"
          options={options}
          value={['cpu-900']}
          selectedOptions={selectedOptions}
          onChange={onChange}
        />
      </QueryClientProvider>
    )
    const queryClient = new QueryClient()
    const { rerender } = render(view([]))
    expect(getField()).toHaveTextContent('1 selected')
    await userEvent.click(getField())
    await screen.findByRole('option', { name: 'CPU 0' })
    await userEvent.keyboard('{ArrowDown}')
    rerender(view([{ id: 'cpu-900', name: 'Core i9' }]))
    expect(getOptionNames().slice(0, 2)).toEqual(['Core i9', 'CPU 0'])
    await userEvent.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      ['cpu-900', 'cpu-0'],
      [
        { id: 'cpu-900', name: 'Core i9' },
        { id: 'cpu-0', name: 'CPU 0' },
      ],
    )
  })

  it('keeps the name of a choice that is taken away and picked again', async () => {
    const { options } = remote(10)
    const { onChange, user } = mount({
      options,
      value: ['cpu-900'],
      selectedOptions: [{ id: 'cpu-900', name: 'Core i9' }],
    })
    await user.click(getField())
    await user.click(await screen.findByRole('option', { name: 'Core i9' }))
    await user.click(screen.getByRole('option', { name: 'Core i9' }))
    expect(onChange).toHaveBeenLastCalledWith(['cpu-900'], [{ id: 'cpu-900', name: 'Core i9' }])
  })
})
