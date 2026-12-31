import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TRPCClientError } from '@trpc/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as z from 'zod'
import { APP_ERROR_CODES } from '@/lib/errors'
import toast from '@/lib/toast'
import { type ApiAnswers, createApiWrapper } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { Role } from '@orm'
import { type AddGameMethod } from './add-game-methods'
import { AddGamePage } from './AddGamePage'

const clerk = vi.hoisted(() => ({ useUser: vi.fn() }))
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))

vi.mock('@clerk/nextjs', () => ({
  useUser: clerk.useUser,
  SignInButton: () => null,
  SignUpButton: () => null,
}))
vi.mock('next/navigation', async () => {
  const { useSearchParams } = await import('@/test/navigation')
  return { useSearchParams, useRouter: () => router }
})
vi.mock('@/lib/toast', () => ({ default: { error: vi.fn() } }))
vi.mock('@/features/human-verification/client', () => ({
  useSubmitWithHumanVerification: () => (submit: () => Promise<unknown>) => submit(),
}))

const SWITCH_2 = { id: 'switch2', name: 'Nintendo Switch 2', key: 'nintendo_switch_2' }
const ARTWORK = '//images.igdb.com/igdb/image/upload'

function getTitle(input: unknown) {
  return z.object({ query: z.string() }).parse(input).query
}

const igdb = vi.fn((input: unknown): unknown => ({
  games: [
    {
      id: 7,
      name: `${getTitle(input)} result`,
      releaseDate: new Date('2020-06-01T00:00:00Z'),
      platforms: [{ id: 508, name: 'Nintendo Switch 2' }],
      genres: [{ id: 1, name: 'Racing' }],
      artworks: [
        { id: 1, width: 2, height: 1, image_id: 'a', url: `https:${ARTWORK}/t_thumb/a.jpg` },
      ],
      imageUrl: `https:${ARTWORK}/t_cover_big/c.jpg`,
      boxartUrl: `https:${ARTWORK}/t_cover_big/c.jpg`,
      bannerUrl: null,
      isErotic: false,
    },
  ],
  count: 1,
}))
const tgdb = vi.fn((input: unknown): unknown => ({
  data: { count: 1, games: [{ id: 9, game_title: `${getTitle(input)} result`, platform: 5 }] },
  include: {
    boxart: {
      base_url: { thumb: 'https://cdn.thegamesdb.net/images/thumb/' },
      data: { 9: [{ id: 1, type: 'boxart', side: 'front', filename: 'boxart/front/9.jpg' }] },
    },
    platform: { data: { 5: { id: 5, name: 'Nintendo Switch 2', alias: 'switch2' } } },
  },
}))
const create = vi.fn((_input: unknown): unknown => ({ id: 'new-game' }))
const requestedPaths: string[] = []

function refuse(appError: unknown) {
  create.mockImplementationOnce(() => {
    throw TRPCClientError.from({
      error: { code: -32600, message: 'refused', data: { appError } },
    })
  })
}

function renderPage(method: AddGameMethod, options: { role?: Role; answers?: ApiAnswers } = {}) {
  const answers: ApiAnswers = {
    'users.me': () => ({ id: 'user-1', role: options.role ?? Role.USER, permissions: [] }),
    'systems.get': () => [SWITCH_2],
    'igdb.searchGames': igdb,
    'tgdb.searchGames': tgdb,
    'games.checkExistingByNamesAndSystems': () => ({}),
    'games.create': create,
    'gameReports.facets': () => ({ handheld: { total: 192 }, pc: { total: 0 } }),
    ...options.answers,
  }
  const recorded = Object.fromEntries(
    Object.entries(answers).map(([path, answer]) => [
      path,
      (input: unknown) => {
        requestedPaths.push(path)
        return answer(input)
      },
    ]),
  )
  render(
    <UrlProvider>
      <AddGamePage method={method} />
    </UrlProvider>,
    { wrapper: createApiWrapper(recorded) },
  )
}

async function search(title: string) {
  const input = screen.getByRole('searchbox', { name: 'Game title' })
  fireEvent.change(input, { target: { value: title } })
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))
}

async function chooseGame(name: RegExp) {
  await userEvent.click(await screen.findByRole('button', { name }))
}

beforeEach(() => {
  vi.clearAllMocks()
  requestedPaths.length = 0
  clerk.useUser.mockReturnValue({ isLoaded: true, user: { id: 'user' } })
  window.history.replaceState(null, '', '/?q=Kart&system=switch2')
  // Chrome returns a promise.
  Element.prototype.scrollIntoView = vi.fn(() => Promise.resolve())
  window.scrollTo = vi.fn()
})

describe('account', () => {
  it('asks signed-out visitors to sign in', () => {
    clerk.useUser.mockReturnValue({ isLoaded: true, user: null })
    renderPage('manual')

    expect(screen.getByText('Sign in to add a game')).toBeInTheDocument()
    expect(requestedPaths).not.toContain('users.me')
  })

  it('does not ask signed-in users to sign in while their account loads', () => {
    renderPage('manual', { answers: { 'users.me': () => new Promise(() => {}) } })

    expect(screen.queryByText('Sign in to add a game')).not.toBeInTheDocument()
  })

  it('sends users who may not fill in a game themselves to the search', async () => {
    renderPage('manual')

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/games/new/search/v2?q=Kart&system=switch2'),
    )
    expect(screen.queryByRole('tab', { name: 'Fill in yourself' })).not.toBeInTheDocument()
  })
})

describe('search', () => {
  it.each([
    ['igdb', igdb, { query: 'Kart', platformId: 508, limit: 20 }],
    ['tgdb', tgdb, { query: 'Kart', systemKey: 'nintendo_switch_2' }],
  ] as const)('searches %s with the search in the address', async (method, service, input) => {
    renderPage(method)

    expect(await screen.findByRole('button', { name: /Kart result/ })).toBeInTheDocument()
    expect(service).toHaveBeenCalledExactlyOnceWith(input)
  })

  it('waits for a known system', async () => {
    window.history.replaceState(null, '', '/?q=Kart&system=unknown')
    renderPage('igdb')
    await screen.findByRole('combobox', { name: 'System' })

    expect(igdb).not.toHaveBeenCalled()
  })

  it('asks for a system before it searches', async () => {
    window.history.replaceState(null, '', '/')
    renderPage('igdb')
    await screen.findByRole('searchbox', { name: 'Game title' })
    await search('Kart')

    expect(screen.getByRole('alert')).toHaveTextContent('Choose a system first')
    expect(igdb).not.toHaveBeenCalled()
  })

  it('searches from two characters on', async () => {
    window.history.replaceState(null, '', '/')
    renderPage('igdb')
    const title = await screen.findByRole('searchbox', { name: 'Game title' })

    fireEvent.change(title, { target: { value: 'M ' } })
    expect(screen.getByRole('button', { name: 'Search' })).toBeDisabled()

    fireEvent.change(title, { target: { value: 'Ma' } })
    expect(screen.getByRole('button', { name: 'Search' })).toBeEnabled()
  })

  it('repeats the same search and returns to the one before with Back', async () => {
    renderPage('igdb')
    await screen.findByText('Kart result')
    await search('Kart')
    await waitFor(() => expect(igdb).toHaveBeenCalledTimes(2))

    await search('Zelda')
    expect(await screen.findByText('Zelda result')).toBeInTheDocument()
    expect(window.location.search).toBe('?q=Zelda&system=switch2')

    act(() => window.history.replaceState(null, '', '/?q=Kart&system=switch2'))
    expect(await screen.findByText('Kart result')).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Game title' })).toHaveValue('Kart')
  })

  it('ignores a late answer to an earlier search', async () => {
    let answerFirst: (value: unknown) => void = () => {}
    igdb.mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)))
    renderPage('igdb')
    await waitFor(() => expect(igdb).toHaveBeenCalledOnce())
    act(() => window.history.pushState(null, '', '/?q=Zelda&system=switch2'))
    expect(await screen.findByText('Zelda result')).toBeInTheDocument()

    await act(async () => answerFirst({ games: [], count: 0 }))
    expect(screen.getByText('Zelda result')).toBeInTheDocument()
  })

  it('offers another try when the service does not answer', async () => {
    igdb.mockImplementationOnce(() => {
      throw TRPCClientError.from({
        error: { code: -32603, message: 'IGDB is unavailable', data: {} },
      })
    })
    renderPage('igdb')

    expect(await screen.findByText('IGDB is unavailable')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Kart result')).toBeInTheDocument()
  })
})

describe('adding a found game', () => {
  it('adds the game from IGDB with the chosen cover', async () => {
    renderPage('igdb')
    await chooseGame(/Kart result/)
    await userEvent.click(screen.getByRole('button', { name: 'Artwork 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add game' }))

    expect(await screen.findByText('Kart result was added')).toBeInTheDocument()
    expect(create).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        title: 'Kart result',
        systemId: 'switch2',
        imageUrl: `https:${ARTWORK}/t_screenshot_med/a.jpg`,
        boxartUrl: `https:${ARTWORK}/t_cover_big/c.jpg`,
        isErotic: false,
        igdbGameId: 7,
      }),
    )
    expect(screen.getByRole('link', { name: 'Add Handheld Report' })).toHaveAttribute(
      'href',
      '/listings/new?gameId=new-game',
    )
    expect(screen.getByRole('link', { name: 'Add PC Report' })).toHaveAttribute(
      'href',
      '/pc-listings/new?gameId=new-game',
    )
  })

  it('keeps the adult content choice for a game from TheGamesDB', async () => {
    renderPage('tgdb')
    await chooseGame(/Kart result/)
    await userEvent.click(screen.getByRole('switch', { name: 'Adult content (18+)' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add game' }))

    await waitFor(() =>
      expect(create).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          imageUrl: 'https://cdn.thegamesdb.net/images/thumb/boxart/front/9.jpg',
          isErotic: true,
          tgdbGameId: 9,
        }),
      ),
    )
  })

  it('links a game that is already here', async () => {
    renderPage('igdb', {
      answers: {
        'games.checkExistingByNamesAndSystems': () => ({ 'Kart result_switch2': 'old-game' }),
      },
    })
    expect(await screen.findByText('Already here')).toBeInTheDocument()
    await chooseGame(/Kart result/)

    const details = screen.getByRole('region', { name: 'Kart result' })
    expect(
      await within(details).findByText(
        'This game is already on EmuReady with 192 Handheld Reports.',
      ),
    ).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: 'View game' })).toHaveAttribute(
      'href',
      '/games/old-game',
    )
    expect(within(details).queryByRole('button', { name: 'Add game' })).not.toBeInTheDocument()
  })

  it('links the game that the server found instead', async () => {
    refuse({ code: APP_ERROR_CODES.GAME_ALREADY_EXISTS, existingGameId: 'old-game' })
    renderPage('igdb')
    await chooseGame(/Kart result/)
    await userEvent.click(screen.getByRole('button', { name: 'Add game' }))

    expect(await screen.findByRole('link', { name: 'View game' })).toHaveAttribute(
      'href',
      '/games/old-game',
    )
  })

  it('says how many reports raise the limit', async () => {
    refuse({ code: APP_ERROR_CODES.GAME_SUBMISSION_LIMIT_EXCEEDED, reportsNeeded: 2 })
    renderPage('igdb')
    await chooseGame(/Kart result/)
    await userEvent.click(screen.getByRole('button', { name: 'Add game' }))

    expect(await screen.findByText(/^Add 2 Compatibility Reports/)).toBeInTheDocument()
  })

  it('stays open after another error', async () => {
    create.mockImplementationOnce(() => {
      throw new Error('No connection')
    })
    renderPage('igdb')
    await chooseGame(/Kart result/)
    await userEvent.click(screen.getByRole('button', { name: 'Add game' }))

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('No connection'))
    expect(screen.getByRole('button', { name: 'Add game' })).toBeEnabled()
  })
})

describe('filling in a game', () => {
  it('names the missing fields', async () => {
    renderPage('manual', { role: Role.AUTHOR })
    await userEvent.click(await screen.findByRole('button', { name: 'Add game' }))

    expect(screen.getByLabelText('Title')).toHaveAccessibleDescription('Enter a title')
    expect(screen.getByRole('combobox', { name: 'System' })).toHaveAccessibleDescription(
      'Choose a system',
    )
    expect(screen.getByLabelText('Title')).toHaveFocus()
    expect(create).not.toHaveBeenCalled()
  })

  it('adds the game', async () => {
    renderPage('manual', { role: Role.AUTHOR })
    await userEvent.type(await screen.findByLabelText('Title'), ' Kart ')
    await userEvent.click(screen.getByRole('combobox', { name: 'System' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Nintendo Switch 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add game' }))

    expect(await screen.findByText('Kart was added')).toBeInTheDocument()
    expect(screen.getByText('You can add a report now.')).toBeInTheDocument()
    expect(create).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ title: 'Kart', systemId: 'switch2', imageUrl: null }),
    )
  })
})
