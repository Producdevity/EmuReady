import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps, StrictMode, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/Dialog'
import { CACHE_DURATIONS } from '@/data/constants'
import { mockListEnd } from '@/test/list-end'
import { Autocomplete } from './Autocomplete'
import {
  type OptionPage,
  type OptionPageInput,
  type RemoteOptions,
  type SelectOption,
} from './combobox/types'

const fruits: SelectOption[] = [
  { id: '1', name: 'Apple' },
  { id: '2', name: 'Banana', description: 'Yellow' },
  { id: '3', name: 'Cherry' },
]

type AutocompleteProps = ComponentProps<typeof Autocomplete<SelectOption>>

function Harness(props: Partial<AutocompleteProps>) {
  const [value, setValue] = useState(props.value ?? null)
  return (
    <Autocomplete
      label="Fruit"
      searchPlaceholder="Search fruits"
      options={fruits}
      {...props}
      value={value}
      onChange={(next, option) => {
        setValue(next)
        props.onChange?.(next, option)
      }}
    />
  )
}

function mount(props: Partial<AutocompleteProps> = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: CACHE_DURATIONS.SHORT } },
  })
  const onChange = vi.fn()
  render(
    <QueryClientProvider client={queryClient}>
      <Harness onChange={onChange} {...props} />
      <button type="button">Outside</button>
    </QueryClientProvider>,
  )
  return { onChange, user: userEvent.setup() }
}

function getField() {
  return screen.getByRole('combobox', { name: 'Fruit', hidden: true })
}
function getSearch() {
  return screen.getByPlaceholderText('Search fruits')
}
function getOptionNames() {
  return screen.queryAllByRole('option').map((option) => option.textContent)
}

async function openWithMouse(user: ReturnType<typeof userEvent.setup>) {
  await user.click(getField())
  return getSearch()
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Autocomplete field', () => {
  it('shows the label, the placeholder and no options until it is opened', () => {
    mount({ placeholder: 'Choose a fruit' })
    expect(getField()).toHaveTextContent('Choose a fruit')
    expect(getField()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('opens from its visible label', async () => {
    const { user } = mount()
    await user.click(screen.getByText('Fruit', { selector: 'label' }))
    expect(screen.getByRole('listbox', { name: 'Fruit' })).toBeInTheDocument()
  })

  it('cannot be opened or cleared when disabled', async () => {
    const { user } = mount({ disabled: true, value: '1' })
    expect(getField()).toBeDisabled()
    await user.click(getField())
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Clear Fruit' })).not.toBeInTheDocument()
  })

  it('passes the error and required state to assistive technology', () => {
    mount({ 'aria-invalid': true, 'aria-describedby': 'fruit-error', 'aria-required': true })
    expect(getField()).toHaveAttribute('aria-invalid', 'true')
    expect(getField()).toHaveAttribute('aria-describedby', 'fruit-error')
    expect(getField()).toHaveAttribute('aria-required', 'true')
  })

  it('follows a value that the parent changes', () => {
    const view = (value: string | null) => (
      <Autocomplete
        label="Fruit"
        searchPlaceholder="Search fruits"
        options={fruits}
        value={value}
        onChange={vi.fn()}
      />
    )
    const { rerender } = render(view('1'))
    expect(getField()).toHaveTextContent('Apple')
    rerender(view('3'))
    expect(getField()).toHaveTextContent('Cherry')
    rerender(view(null))
    expect(getField()).toHaveTextContent('Select an option')
  })

  it('reports when it loses focus by closing', async () => {
    const onBlur = vi.fn()
    const { user } = mount({ onBlur })
    await openWithMouse(user)
    expect(onBlur).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(onBlur).toHaveBeenCalledOnce()
  })

  it('reports when it loses focus without being opened', async () => {
    const onBlur = vi.fn()
    const { user } = mount({ onBlur })
    await user.tab()
    expect(getField()).toHaveFocus()
    await user.tab()
    expect(onBlur).toHaveBeenCalledOnce()
  })

  it('does not put a choice back that the parent clears while the list is open', async () => {
    const view = (value: string | null) => (
      <Autocomplete
        label="Fruit"
        searchPlaceholder="Search fruits"
        options={fruits}
        value={value}
        onChange={vi.fn()}
      />
    )
    const { rerender } = render(view('3'))
    await openWithMouse(userEvent.setup())
    expect(getOptionNames()).toEqual(['Cherry', 'Apple', 'BananaYellow'])
    rerender(view(null))
    expect(getOptionNames()).toEqual(['Apple', 'BananaYellow', 'Cherry'])
  })
})

describe('Autocomplete with a fixed list', () => {
  it('shows every option on opening and picks one with the mouse', async () => {
    const { onChange, user } = mount()
    await openWithMouse(user)
    expect(getOptionNames()).toEqual(['Apple', 'BananaYellow', 'Cherry'])
    await user.click(screen.getByRole('option', { name: /Banana/ }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2', fruits[1])
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(getField()).toHaveTextContent('Banana')
    expect(getField()).toHaveFocus()
  })

  it.each([
    ['the start of a name', 'app', ['Apple']],
    ['the middle of a name', 'err', ['Cherry']],
    ['another case', 'CHERRY', ['Cherry']],
    ['the description', 'yellow', ['BananaYellow']],
    ['words in any order', 'yellow ban', ['BananaYellow']],
    ['only spaces', '   ', ['Apple', 'BananaYellow', 'Cherry']],
  ])('finds options by %s', async (_, text, expected) => {
    const { user } = mount()
    await user.type(await openWithMouse(user), text)
    expect(getOptionNames()).toEqual(expected)
  })

  it('says so when nothing matches, in the words of the form if given', async () => {
    const { user } = mount({ emptyMessage: <p>No such fruit</p> })
    await user.type(await openWithMouse(user), 'zzz')
    expect(screen.getByRole('status')).toHaveTextContent('No such fruit')
  })

  it('handles an empty list', async () => {
    const { user } = mount({ options: [] })
    await openWithMouse(user)
    expect(screen.getByRole('status')).toHaveTextContent('No results found.')
  })

  it('updates an open list when the data changes but its length does not', async () => {
    const view = (options: SelectOption[]) => (
      <Autocomplete
        label="Fruit"
        searchPlaceholder="Search fruits"
        options={options}
        value={null}
        onChange={vi.fn()}
      />
    )
    const { rerender } = render(view([{ id: '1', name: 'Old' }]))
    fireEvent.click(getField())
    rerender(view([{ id: '1', name: 'New' }]))
    expect(getOptionNames()).toEqual(['New'])
  })

  it('starts with the current choice at the top, marked as selected', async () => {
    const { user } = mount({ value: '3' })
    await openWithMouse(user)
    expect(getOptionNames()).toEqual(['Cherry', 'Apple', 'BananaYellow'])
    expect(screen.getByRole('option', { name: 'Cherry' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('option', { name: 'Apple' })).toHaveAttribute('aria-selected', 'false')
  })

  it('closes without a change when the current choice is picked again', async () => {
    const { onChange, user } = mount({ value: '3' })
    await openWithMouse(user)
    await user.click(screen.getByRole('option', { name: 'Cherry' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('clears the choice', async () => {
    const { onChange, user } = mount({ value: '1' })
    await user.click(screen.getByRole('button', { name: 'Clear Fruit' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null, null)
    expect(getField()).toHaveTextContent('Select an option')
  })

  it('renders a long list in steps', async () => {
    const listEnd = mockListEnd()
    const many = Array.from({ length: 120 }, (_, index) => ({
      id: String(index),
      name: `Option ${index}`,
    }))
    const { user } = mount({ options: many })
    await openWithMouse(user)
    expect(screen.getAllByRole('option')).toHaveLength(50)
    expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-setsize', '-1')
    await listEnd.reach()
    await listEnd.reach()
    expect(screen.getAllByRole('option')).toHaveLength(120)
    expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-setsize', '120')
    expect(listEnd.isWatched()).toBe(false)
  })
})

describe('Autocomplete keyboard use', () => {
  it.each(['{Enter}', ' ', '{ArrowDown}'])('opens with "%s"', async (key) => {
    const { user } = mount()
    await user.tab()
    expect(getField()).toHaveFocus()
    await user.keyboard(key)
    expect(getSearch()).toHaveFocus()
    expect(getSearch()).toHaveValue('')
  })

  it('only focuses the search on a touch screen when a key opened the list', async () => {
    vi.stubGlobal('matchMedia', (query: string) =>
      Object.assign(new EventTarget(), { matches: query === '(pointer: coarse)', media: query }),
    )
    const { user } = mount()
    await openWithMouse(user)
    expect(getSearch()).not.toHaveFocus()
    await user.keyboard('{Escape}')
    await user.keyboard('ch')
    expect(getSearch()).toHaveFocus()
    expect(getSearch()).toHaveValue('ch')
  })

  it('opens with the typed letter already in the search', async () => {
    const { user } = mount()
    await user.tab()
    await user.keyboard('ch')
    expect(getSearch()).toHaveValue('ch')
    expect(getOptionNames()).toEqual(['Cherry'])
  })

  it('moves through the options, wraps around and picks with Enter', async () => {
    const { onChange, user } = mount()
    const search = await openWithMouse(user)
    const activeName = () =>
      document.getElementById(search.getAttribute('aria-activedescendant') ?? '')?.textContent

    expect(search).not.toHaveAttribute('aria-activedescendant')
    await user.keyboard('{ArrowDown}')
    expect(activeName()).toBe('Apple')
    await user.keyboard('{ArrowUp}')
    expect(activeName()).toBe('Cherry')
    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(activeName()).toBe('BananaYellow')
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2', fruits[1])
    expect(getField()).toHaveFocus()
  })

  it('picks the best match with Enter right after typing', async () => {
    const { onChange, user } = mount()
    await user.type(await openWithMouse(user), 'ban{Enter}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2', fruits[1])
  })

  it('starts again at the first match after the search changes', async () => {
    const { user } = mount()
    const search = await openWithMouse(user)
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
    await user.type(search, 'a')
    expect(search).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[0].id)
  })

  it('keeps Enter away from the form while the list is open', async () => {
    const onSubmit = vi.fn((event: React.SubmitEvent) => event.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <Harness />
        <input aria-label="Other" />
      </form>,
    )
    const user = userEvent.setup()
    await user.click(getField())
    await user.keyboard('{Enter}')
    await user.keyboard('zzz{Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('closes with Escape without passing it on, and forgets the search', async () => {
    const { onChange, user } = mount()
    const onEscape = vi.fn()
    const handleKeyDown = (event: KeyboardEvent) => onEscape(event.defaultPrevented)
    document.addEventListener('keydown', handleKeyDown)
    await user.type(await openWithMouse(user), 'app')
    onEscape.mockClear()
    await user.keyboard('{Escape}')
    document.removeEventListener('keydown', handleKeyDown)

    expect(onEscape).toHaveBeenCalledExactlyOnceWith(true)
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
    expect(getField()).toHaveFocus()
    expect(await openWithMouse(user)).toHaveValue('')
  })

  it('closes on an outside click', async () => {
    const { user } = mount()
    await openWithMouse(user)
    await user.click(screen.getByText('Outside'))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('clears the search and keeps the focus there', async () => {
    const { user } = mount()
    await user.type(await openWithMouse(user), 'app')
    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(getSearch()).toHaveValue('')
    expect(getSearch()).toHaveFocus()
    expect(getOptionNames()).toHaveLength(3)
  })

  it('connects the search with the list', async () => {
    const { user } = mount()
    const search = await openWithMouse(user)
    const list = screen.getByRole('listbox', { name: 'Fruit' })
    expect(search).toHaveAttribute('role', 'combobox')
    expect(search).toHaveAttribute('aria-controls', list.id)
    expect(within(list).getAllByRole('option')[1]).toHaveAttribute('aria-posinset', '2')
  })
})

describe('Autocomplete that accepts other text', () => {
  it('offers the typed text as the last row', async () => {
    const { onChange, user } = mount({ allowText: true })
    await user.type(await openWithMouse(user), 'app')
    expect(getOptionNames()).toEqual(['Apple', 'Use "app"'])
    await user.click(screen.getByRole('option', { name: 'Use "app"' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith('app', null)
    expect(getField()).toHaveTextContent('app')
  })

  it('does not offer text that is already an option', async () => {
    const { user } = mount({ allowText: true })
    await user.type(await openWithMouse(user), 'APPLE')
    expect(getOptionNames()).toEqual(['Apple'])
  })

  it('uses the trimmed text with Enter when nothing matches', async () => {
    const { onChange, user } = mount({ allowText: true })
    await user.type(await openWithMouse(user), '  Dragon fruit {Enter}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('Dragon fruit', null)
  })

  it('opens a typed value for editing', async () => {
    const { onChange, user } = mount({ allowText: true, value: 'Dragon' })
    expect(getField()).toHaveTextContent('Dragon')
    const search = await openWithMouse(user)
    expect(search).toHaveValue('Dragon')
    await user.keyboard(' fruit{Enter}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('Dragon fruit', null)
  })
})

describe('Autocomplete with a server list', () => {
  const pages = {
    all: { options: fruits, hasMore: false },
    cherry: { options: [fruits[2]], hasMore: false },
  }

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  function mountRemote(
    loadPage: (input: OptionPageInput) => Promise<OptionPage<SelectOption>>,
    options: Partial<RemoteOptions<SelectOption>> = {},
    props: Partial<AutocompleteProps> = {},
  ) {
    const load = vi.fn(loadPage)
    const result = mount({ options: { queryKey: ['fruit'], loadPage: load, ...options }, ...props })
    return { ...result, load, user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }) }
  }

  const settle = () => act(() => vi.advanceTimersByTimeAsync(10))

  function deferredPages() {
    const requests: Record<string, PromiseWithResolvers<OptionPage<SelectOption>>> = {}
    return {
      requests,
      loadPage: (input: OptionPageInput) =>
        (requests[input.search ?? ''] = Promise.withResolvers()).promise,
    }
  }

  it('loads nothing until the field is used', async () => {
    const { load, user } = mountRemote(async () => pages.all)
    await act(() => vi.advanceTimersByTimeAsync(1000))
    expect(load).not.toHaveBeenCalled()
    await openWithMouse(user)
    expect(await screen.findByRole('option', { name: 'Apple' })).toBeInTheDocument()
    expect(load).toHaveBeenCalledExactlyOnceWith({ search: undefined, limit: 50, offset: 0 })
  })

  it('waits for a pause in typing before it searches', async () => {
    const { load, user } = mountRemote(async (input) => (input.search ? pages.cherry : pages.all))
    const search = await openWithMouse(user)
    await screen.findByRole('option', { name: 'Apple' })
    load.mockClear()
    for (const value of ['c', 'ch', 'che']) {
      fireEvent.change(search, { target: { value } })
      await act(() => vi.advanceTimersByTimeAsync(100))
    }
    expect(load).not.toHaveBeenCalled()
    await waitFor(() =>
      expect(load).toHaveBeenCalledExactlyOnceWith({ search: 'che', limit: 50, offset: 0 }),
    )
    expect(getOptionNames()).toEqual(['Cherry'])
  })

  it('narrows the loaded options at once and picks from them while a search is running', async () => {
    const { requests, loadPage } = deferredPages()
    const { onChange, user } = mountRemote(loadPage)
    const search = await openWithMouse(user)
    await act(async () => requests[''].resolve(pages.all))

    fireEvent.change(search, { target: { value: 'kiwi' } })
    expect(getOptionNames()).toEqual([])
    await user.keyboard('{Enter}')
    expect(onChange).not.toHaveBeenCalled()

    fireEvent.change(search, { target: { value: 'cherry' } })
    expect(getOptionNames()).toEqual(['Cherry'])
    expect(requests.cherry).toBeUndefined()
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('3', fruits[2])
  })

  it('shows an earlier search again without waiting', async () => {
    const { user } = mountRemote(async (input) => (input.search ? pages.cherry : pages.all))
    const search = await openWithMouse(user)
    await screen.findByRole('option', { name: 'Apple' })
    fireEvent.change(search, { target: { value: 'cherry' } })
    await act(() => vi.advanceTimersByTimeAsync(300))
    fireEvent.change(search, { target: { value: '' } })
    expect(getOptionNames()).toHaveLength(fruits.length)
    expect(screen.getByRole('listbox')).toHaveAttribute('aria-busy', 'false')
  })

  it('loads the first page once when the pointer reaches the field', async () => {
    const { load, user } = mountRemote(async () => pages.all)
    await user.hover(getField())
    expect(load).toHaveBeenCalledOnce()
    await settle()
    await openWithMouse(user)
    expect(getOptionNames()).toHaveLength(fruits.length)
    expect(load).toHaveBeenCalledOnce()
  })

  it.each(['resolves', 'fails'] as const)(
    'ignores an older search that %s after a newer one',
    async (outcome) => {
      const { requests, loadPage } = deferredPages()
      const { user } = mountRemote(loadPage)
      const search = await openWithMouse(user)
      fireEvent.change(search, { target: { value: 'app' } })
      await act(() => vi.advanceTimersByTimeAsync(300))
      fireEvent.change(search, { target: { value: 'cherry' } })
      await act(() => vi.advanceTimersByTimeAsync(300))
      await act(async () => requests.cherry.resolve(pages.cherry))
      await act(async () => {
        if (outcome === 'resolves') requests.app.resolve(pages.all)
        else requests.app.reject(new Error('Too late'))
      })
      await settle()
      expect(getOptionNames()).toEqual(['Cherry'])
      expect(screen.queryByText(/Couldn't load/)).not.toBeInTheDocument()
    },
  )

  it('asks for a longer search when the list needs one', async () => {
    const { load, user } = mountRemote(async () => pages.cherry, { minSearchLength: 2 })
    const search = await openWithMouse(user)
    expect(screen.getByRole('status')).toHaveTextContent('Type at least 2 characters to search')
    await user.type(search, 'c')
    await act(() => vi.advanceTimersByTimeAsync(500))
    expect(load).not.toHaveBeenCalled()
    await user.type(search, 'h')
    expect(await screen.findByRole('option', { name: 'Cherry' })).toBeInTheDocument()
    fireEvent.change(search, { target: { value: '' } })
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })

  it('shows that it is loading, then that nothing was found', async () => {
    const { requests, loadPage } = deferredPages()
    const { user } = mountRemote(loadPage)
    await openWithMouse(user)
    expect(screen.getByRole('status')).toHaveTextContent('Loading...')
    expect(screen.getByRole('listbox')).toHaveAttribute('aria-busy', 'true')
    await act(async () => requests[''].resolve({ options: [], hasMore: false }))
    await settle()
    expect(screen.getByRole('status')).toHaveTextContent('No results found.')
  })

  it('can try again after a failure', async () => {
    let isDown = true
    const { user } = mountRemote(async () => {
      if (isDown) throw new Error('Down')
      return pages.all
    })
    await openWithMouse(user)
    expect(await screen.findByText("Couldn't load the options.")).toBeInTheDocument()
    expect(screen.queryByText('No results found.')).not.toBeInTheDocument()
    isDown = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('option', { name: 'Apple' })).toBeInTheDocument()
    expect(screen.queryByText("Couldn't load the options.")).not.toBeInTheDocument()
  })

  it('loads the next page near the end of the list, once', async () => {
    const listEnd = mockListEnd()
    const { load, user } = mountRemote(async ({ offset }) => ({
      options: Array.from({ length: offset === 0 ? 50 : 10 }, (_, index) => ({
        id: String(offset + index),
        name: `Option ${offset + index}`,
      })),
      hasMore: offset === 0,
    }))
    await openWithMouse(user)
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(50))
    await listEnd.reach()
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(60))
    expect(load).toHaveBeenCalledTimes(2)
    expect(load).toHaveBeenLastCalledWith({ search: undefined, limit: 50, offset: 50 })
    expect(listEnd.isWatched()).toBe(false)
  })

  it('names a choice that is not loaded', () => {
    mountRemote(async () => pages.all, {}, { value: '9', selectedOption: { id: '9', name: 'Fig' } })
    expect(getField()).toHaveTextContent('Fig')
  })

  it('keeps the name of a picked option after it closes', async () => {
    const { user } = mountRemote(async () => pages.all)
    await openWithMouse(user)
    await user.click(await screen.findByRole('option', { name: 'Cherry' }))
    expect(getField()).toHaveTextContent('Cherry')
  })

  it('keeps the fixed options available when the server fails', async () => {
    const { onChange, user } = mountRemote(() => Promise.reject(new Error('Down')), {
      fixedOptions: [{ id: 'none', name: 'None' }],
    })
    await openWithMouse(user)
    expect(await screen.findByText("Couldn't load the options.")).toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: 'None' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith('none', { id: 'none', name: 'None' })
  })

  it('picks a matching fixed option with Enter while a search is running', async () => {
    const { requests, loadPage } = deferredPages()
    const { onChange, user } = mountRemote(loadPage, {
      fixedOptions: [{ id: 'none', name: 'None' }],
    })
    const search = await openWithMouse(user)
    await act(async () => requests[''].resolve(pages.all))
    fireEvent.change(search, { target: { value: 'non' } })
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('none', { id: 'none', name: 'None' })
  })

  it('does not use the typed text with Enter while a search is running', async () => {
    const { requests, loadPage } = deferredPages()
    const { onChange, user } = mountRemote(loadPage, {}, { allowText: true })
    const search = await openWithMouse(user)
    await act(async () => requests[''].resolve(pages.all))
    fireEvent.change(search, { target: { value: 'cherr' } })
    expect(getOptionNames()).toEqual(['Cherry', 'Use "cherr"'])
    fireEvent.change(search, { target: { value: 'kiwi' } })
    expect(getOptionNames()).toEqual(['Use "kiwi"'])
    await user.keyboard('{Enter}')
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('{ArrowDown}{Enter}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('kiwi', null)
  })

  it('uses the typed text with Enter once the search found nothing', async () => {
    const { requests, loadPage } = deferredPages()
    const { onChange, user } = mountRemote(loadPage, {}, { allowText: true })
    const search = await openWithMouse(user)
    await act(async () => requests[''].resolve(pages.all))
    fireEvent.change(search, { target: { value: 'kiwi' } })
    await waitFor(() => expect(requests).toHaveProperty('kiwi'))
    await act(async () => requests.kiwi.resolve({ options: [], hasMore: false }))
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('kiwi', null)
  })

  it('shows a notice from the server under the list', async () => {
    const { user } = mountRemote(async () => ({ ...pages.all, notice: 'Some fruit is missing.' }))
    await openWithMouse(user)
    expect(await screen.findByText('Some fruit is missing.')).toBeInTheDocument()
  })

  it('loads once in Strict Mode', async () => {
    const load = vi.fn(async () => pages.all)
    render(
      <StrictMode>
        <QueryClientProvider client={new QueryClient()}>
          <Harness options={{ queryKey: ['fruit'], loadPage: load }} />
        </QueryClientProvider>
      </StrictMode>,
    )
    fireEvent.click(getField())
    await screen.findByRole('option', { name: 'Apple' })
    expect(load).toHaveBeenCalledOnce()
  })
})

describe('Autocomplete inside a dialog', () => {
  async function openInDialog() {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Dialog defaultOpen>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Add game</DialogTitle>
            <Harness onChange={onChange} />
          </DialogContent>
        </Dialog>
      </QueryClientProvider>,
    )
    await openWithMouse(user)
    return { onChange, user }
  }

  it('picks with the mouse', async () => {
    const { onChange, user } = await openInDialog()
    await user.click(screen.getByRole('option', { name: 'Cherry' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith('3', fruits[2])
  })

  it('scrolls with the mouse wheel', async () => {
    await openInDialog()
    const list = screen.getByRole('listbox')
    list.style.overflowY = 'auto'
    vi.spyOn(list, 'scrollHeight', 'get').mockReturnValue(1000)
    vi.spyOn(list, 'clientHeight', 'get').mockReturnValue(100)

    const wheel = createEvent.wheel(screen.getByRole('option', { name: 'Apple' }), { deltaY: 50 })
    fireEvent(screen.getByRole('option', { name: 'Apple' }), wheel)
    expect(wheel.defaultPrevented).toBe(false)
  })

  it('closes with Escape and keeps the dialog open', async () => {
    const { user } = await openInDialog()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
    expect(screen.getByRole('dialog', { name: 'Add game' })).toBeInTheDocument()
  })
})
