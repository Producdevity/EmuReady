import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GamesPage } from '@/features/reports/browse/client/games/GamesPage'
import { BrowseGamesInputSchema } from '@/features/reports/browse/shared/report-browse.schemas'
import { createApiWrapper } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { Role } from '@orm'

const session = vi.hoisted(() => ({ isSignedIn: true }))

vi.mock('next/navigation', () => import('@/test/navigation'))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({
    user: session.isSignedIn ? { id: 'clerk-user' } : null,
    isSignedIn: session.isSignedIn,
    isLoaded: true,
  }),
}))

const NO_FIRST_PAGE = Promise.resolve(null)

const id = (number: number) => `00000000-0000-4000-a000-00000000000${number}`
const game = {
  id: id(1),
  title: 'Test Game',
  imageUrl: null,
  boxartUrl: null,
  bannerUrl: null,
  system: { id: id(6), name: 'Nintendo Switch', key: null },
  isPending: false,
  rank: 1,
  reportCount: 65,
}

describe('games list', () => {
  const list = vi.fn<(input: unknown) => unknown>()
  const saveSettings = vi.fn<(input: unknown) => unknown>()
  let currentUser: () => unknown
  let preferences: object

  beforeEach(() => {
    window.localStorage.clear()
    session.isSignedIn = true
    currentUser = () => ({ role: Role.USER, permissions: [] })
    preferences = { devicePreferences: [], socPreferences: [] }
    saveSettings.mockReset().mockReturnValue({})
    list.mockReset().mockReturnValue(answer([game]))
  })

  function answer(games: unknown[]) {
    return {
      games,
      pagination: {
        total: games.length,
        pages: 1,
        page: 1,
        offset: 0,
        limit: 48,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    }
  }

  function openPage(query = '') {
    window.history.replaceState(null, '', `/games${query && `?${query}`}`)
    const ApiWrapper = createApiWrapper({
      'reportBrowse.games': list,
      'reportBrowse.summary': () => ({
        ratings: [65, 0, 0, 0, 0, 0, 0, 0],
        otherType: [3, 0, 0, 0, 0, 0, 0, 0],
        sameChip: null,
      }),
      'reportBrowse.optionTotals': () => ({ options: {}, memorySizes: [] }),
      'reportBrowse.selected': () => ({
        options: {
          systemIds: [{ id: id(6), name: 'Nintendo Switch', detail: null }],
          deviceIds: [{ id: id(7), name: 'AYN Odin 2', detail: null }],
          socIds: [{ id: id(8), name: 'Snapdragon 8 Gen 2', detail: null }],
        },
        settings: [],
      }),
      'performanceScales.get': () => [
        { id: 1, rank: 1, label: 'Perfect', description: null },
        { id: 3, rank: 3, label: 'Playable', description: null },
      ],
      'pcListings.presets.get': () => [],
      'userPreferences.get': () => preferences,
      'userPreferences.update': saveSettings,
      'userPreferences.removeDevice': () => {
        preferences = { ...preferences, devicePreferences: [] }
        return { success: true }
      },
      'reportBrowse.options': () => [
        { id: id(7), name: 'Odin 2', group: 'AYN', detail: null, ratings: [1] },
      ],
      'users.me': () => currentUser(),
    })
    render(<GamesPage firstPage={NO_FIRST_PAGE} />, {
      wrapper: (props: PropsWithChildren) => (
        <ApiWrapper>
          <UrlProvider>{props.children}</UrlProvider>
        </ApiWrapper>
      ),
    })
  }

  function lastInput() {
    return BrowseGamesInputSchema.parse(list.mock.lastCall?.[0])
  }

  it('shows the games with their most common rating', async () => {
    openPage()

    const game = await screen.findByRole('link', { name: /Test Game/ })
    expect(game).toHaveAttribute('href', `/games/${id(1)}`)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('1 game')
    await waitFor(() => expect(game).toHaveTextContent('Perfect, 65 reports'))
  })

  describe('with saved hardware', () => {
    const device = { id: id(7), modelName: 'Odin 2', brand: { name: 'AYN' } }
    const save = (settings: object) => {
      preferences = {
        devicePreferences: [{ deviceId: device.id, device }],
        socPreferences: [{ socId: id(8) }],
        defaultToUserDevices: false,
        defaultToUserSocs: false,
        ...settings,
      }
    }

    it.each([
      { settings: {}, deviceIds: [], socIds: [] },
      { settings: { defaultToUserDevices: true }, deviceIds: [id(7)], socIds: [] },
      { settings: { defaultToUserSocs: true }, deviceIds: [], socIds: [id(8)] },
    ])('starts as the profile says: $settings', async ({ settings, deviceIds, socIds }) => {
      save(settings)
      openPage()
      await screen.findByText('Test Game')
      expect(lastInput().filters).toMatchObject({ deviceIds, socIds })
    })

    it('saves the Your device switch in the profile', async () => {
      const user = userEvent.setup()
      save({ defaultToUserDevices: true })
      openPage()

      await user.click(await screen.findByRole('switch', { name: /Your device/ }))

      await waitFor(() =>
        expect(saveSettings).toHaveBeenCalledWith({ defaultToUserDevices: false }),
      )
      await waitFor(() => expect(lastInput().filters).toMatchObject({ deviceIds: [] }))
    })

    it('returns the focus after the last device is removed', async () => {
      const user = userEvent.setup()
      save({})
      openPage()

      await user.click(await screen.findByRole('button', { name: 'Edit your devices' }))
      await user.click(await screen.findByRole('checkbox', { name: /Odin 2/ }))
      await waitFor(() => expect(screen.getByRole('checkbox', { name: /Odin 2/ })).toBeEnabled())
      await user.click(screen.getByRole('button', { name: 'Done' }))

      await waitFor(() =>
        expect(screen.getByRole('button', { name: /Choose your device/ })).toHaveFocus(),
      )
    })
  })

  it.each([
    { raw: '2', page: 2 },
    { raw: '-1', page: 1 },
    { raw: 'invalid', page: 1 },
    { raw: String(Number.MAX_SAFE_INTEGER), page: 1 },
  ])('reads page $raw of the address as $page', async ({ raw, page }) => {
    openPage(`page=${raw}`)
    await screen.findByText('Test Game')
    expect(lastInput().page).toBe(page)
  })

  it('moves to the last page when the page in the address does not exist', async () => {
    list.mockImplementation((input) => {
      const { page } = BrowseGamesInputSchema.parse(input)
      const { pagination } = answer([])
      return {
        games: page > 2 ? [] : [game],
        pagination: { ...pagination, total: 49, pages: 2, page },
      }
    })
    openPage('page=9')

    expect(await screen.findByText('Test Game')).toBeVisible()
    expect(window.location.search).toBe('?page=2')
  })

  it('searches titles and goes back to the first page', async () => {
    const user = userEvent.setup()
    openPage('page=2')
    await screen.findByText('Test Game')

    await user.type(screen.getByRole('searchbox', { name: 'Search in these games' }), 'zelda')

    await waitFor(() =>
      expect(lastInput()).toMatchObject({
        page: 1,
        filters: { search: 'zelda', searchTitles: true },
      }),
    )
    await waitFor(() => expect(window.location.search).toBe('?search=zelda'))
  })

  it('includes games without reports until a filter needs reports', async () => {
    const user = userEvent.setup()
    openPage(`systemIds=${id(6)}`)
    await screen.findByText('Test Game')

    await user.click(screen.getByRole('switch', { name: 'Include games without reports' }))
    await waitFor(() => expect(lastInput().scope).toBe('all'))
    expect(screen.queryByRole('switch', { name: 'Only games without reports' })).toBeNull()

    await user.click(screen.getByRole('switch', { name: 'Only my reports' }))
    await waitFor(() => expect(lastInput().scope).toBe('withReports'))
    const withoutReports = screen.getByRole('switch', { name: 'Include games without reports' })
    expect(withoutReports).toBeDisabled()
    expect(withoutReports).not.toBeChecked()
    expect(withoutReports).toHaveAccessibleDescription('Not with these filters')
  })

  it('lets a moderator list only the games without reports', async () => {
    const user = userEvent.setup()
    currentUser = () => ({ role: Role.MODERATOR, permissions: [] })
    openPage()

    await user.click(await screen.findByRole('switch', { name: 'Only games without reports' }))

    await waitFor(() => expect(lastInput().scope).toBe('withoutReports'))
  })

  it('keeps the focus on the page when filters are removed', async () => {
    const user = userEvent.setup()
    openPage(`systemIds=${id(6)}&search=zelda&minRating=1`)
    await screen.findByText('Test Game')
    const chips = within(await screen.findByRole('list', { name: 'Active filters' }))

    await user.click(await chips.findByRole('button', { name: 'Remove Nintendo Switch' }))
    expect(chips.queryByRole('button', { name: 'Remove Nintendo Switch' })).toBeNull()
    expect(chips.getByRole('button', { name: /^Remove Perfect/ })).toHaveFocus()

    await user.click(chips.getByRole('button', { name: 'Remove “zelda”' }))
    expect(chips.getByRole('button', { name: /^Remove Perfect/ })).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(screen.queryByRole('list', { name: 'Active filters' })).toBeNull()
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  })

  it.each([
    { button: 'Clear all', getFocused: () => screen.getByRole('heading', { level: 1 }) },
    { button: 'Clear Rating', getFocused: () => screen.getAllByRole('slider')[0] },
    { button: 'Clear System', getFocused: () => screen.getByRole('button', { name: /^System/ }) },
  ])('moves the focus after "$button"', async ({ button, getFocused }) => {
    const user = userEvent.setup()
    openPage(`systemIds=${id(6)}&minRating=1`)
    await screen.findByText('Test Game')

    const [pressed] = await screen.findAllByRole('button', { name: button })
    if (!pressed) throw new Error(`No button "${button}"`)
    await user.click(pressed)
    expect(getFocused()).toHaveFocus()
  })

  it('switches to PC reports on the same page and keeps the system', async () => {
    const user = userEvent.setup()
    openPage(`systemIds=${id(6)}`)
    await screen.findByText('Test Game')

    const filters = screen.getByRole('complementary', { name: 'Filters' })
    await user.click(within(filters).getByRole('tab', { name: 'PC 3' }))

    await waitFor(() =>
      expect(lastInput().filters).toMatchObject({ type: 'pc', systemIds: [id(6)] }),
    )
    expect(window.location.search).toContain('type=pc')
  })

  it.each([
    { role: Role.SUPER_ADMIN, href: '/games/new' },
    { role: Role.MODERATOR, href: '/games/new' },
    { role: Role.USER, href: '/games/new/search/v2' },
  ])('sends a $role to $href to add a game', async ({ role, href }) => {
    currentUser = () => ({ role, permissions: [] })
    openPage()
    expect(await screen.findByRole('link', { name: 'Add a game' })).toHaveAttribute('href', href)
  })

  it('offers visitors without an account no way to add a game', async () => {
    session.isSignedIn = false
    openPage()
    await screen.findByText('Test Game')
    expect(screen.queryByRole('link', { name: 'Add a game' })).toBeNull()
  })

  it('opens the filters in a sheet on a phone', async () => {
    const user = userEvent.setup()
    openPage()
    await screen.findByText('Test Game')

    await user.click(screen.getByRole('button', { name: 'Filters' }))
    const sheet = await screen.findByRole('dialog', { name: 'Filters' })
    await user.click(within(sheet).getByRole('button', { name: 'Show 1 game' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
