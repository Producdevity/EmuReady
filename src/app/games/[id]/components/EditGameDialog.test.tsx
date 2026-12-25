import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { api } from '@/lib/api'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm'
import { GameMenu } from './GameMenu'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/components/games/images/GameImageSearch', () => ({
  GameImageSearch: (props: {
    system: { key: string | null }
    canSearchIgdb: boolean
    onPick: (url: string) => void
  }) => (
    <button onClick={() => props.onPick(NEW_IMAGE)}>
      {`Pick image for ${props.system.key ?? 'any system'}, ${props.canSearchIgdb ? 'with' : 'without'} IGDB`}
    </button>
  ),
}))

const NEW_IMAGE = 'https://images.igdb.com/new.webp'
const OTHER_IMAGE = 'https://images.example/cover.webp'

const storedGame = {
  id: 'game-1',
  title: 'Bayonetta',
  systemId: 'system-1',
  system: { name: 'Nintendo Switch', key: 'nintendo_switch' },
  imageUrl: OTHER_IMAGE,
  boxartUrl: null,
  bannerUrl: null,
  isErotic: false,
  submittedBy: 'user-1',
  status: ApprovalStatus.PENDING,
}

const loadGame = vi.fn<() => unknown>()
const update = vi.fn<(input: unknown) => unknown>()
const updateOwnPendingGame = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  loadGame.mockReturnValue(storedGame)
  update.mockReturnValue(storedGame)
  updateOwnPendingGame.mockReturnValue(storedGame)
})

const MODERATOR = { role: Role.MODERATOR, permissions: [PERMISSIONS.EDIT_GAMES] }
const OWNER = { role: Role.USER, permissions: [] }

function GamePage() {
  const gameQuery = api.games.byId.useQuery({ id: 'game-1' })
  const viewerQuery = api.users.me.useQuery()
  if (!gameQuery.data || !viewerQuery.data) return null
  return <GameMenu game={gameQuery.data} viewer={viewerQuery.data} />
}

function renderPage(viewer: { id?: string; role: Role; permissions: string[] }) {
  render(<GamePage />, {
    wrapper: createApiWrapper({
      'games.byId': loadGame,
      'games.update': update,
      'games.updateOwnPendingGame': updateOwnPendingGame,
      'users.me': () => ({ id: 'user-1', ...viewer }),
    }),
  })
}

async function openDialog() {
  await userEvent.click(await screen.findByRole('button', { name: 'More for this game' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Edit game' }))
}

async function openForm(viewer: Parameters<typeof renderPage>[0] = MODERATOR) {
  renderPage(viewer)
  await openDialog()
}

function save() {
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
}

function pressEscape() {
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
}

it('saves a removed image as removed', async () => {
  await openForm()
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
  save()

  await waitFor(() =>
    expect(update).toHaveBeenCalledExactlyOnceWith({
      id: 'game-1',
      title: 'Bayonetta',
      systemId: 'system-1',
      imageUrl: null,
      boxartUrl: null,
      bannerUrl: null,
      isErotic: false,
    }),
  )
})

it('puts a picked image in the selected field and returns to the form', async () => {
  await openForm()
  fireEvent.click(screen.getByRole('radio', { name: 'Box art' }))
  fireEvent.click(screen.getByRole('button', { name: 'Search images' }))
  fireEvent.click(screen.getByRole('button', { name: /^Pick image/ }))

  expect(screen.queryByRole('dialog', { name: 'Search images: Box art' })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Box art address')).toHaveValue(NEW_IMAGE)
  save()
  await waitFor(() =>
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        imageUrl: OTHER_IMAGE,
        boxartUrl: NEW_IMAGE,
      }),
    ),
  )
})

it.each([
  ['nintendo_switch', 'Pick image for nintendo_switch, with IGDB'],
  [null, 'Pick image for any system, with IGDB'],
])('searches images for the system %s right away', async (key, name) => {
  loadGame.mockReturnValue({
    ...storedGame,
    system: { ...storedGame.system, key },
  })
  await openForm()
  fireEvent.click(screen.getByRole('button', { name: 'Search images' }))

  expect(screen.getByRole('button', { name })).toBeInTheDocument()
})

it('forgets cancelled changes', async () => {
  await openForm()
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Something else' } })
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await openDialog()

  expect(screen.getByLabelText('Title')).toHaveValue('Bayonetta')
})

it('keeps special characters in the title', async () => {
  loadGame.mockReturnValue({ ...storedGame, title: 'Fate/stay night [Deluxe] + Picross+' })
  await openForm()
  save()

  await waitFor(() =>
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Fate/stay night [Deluxe] + Picross+' }),
    ),
  )
})

it('rejects a title without any text', async () => {
  await openForm()
  const title = screen.getByLabelText('Title')
  fireEvent.change(title, { target: { value: '   ' } })
  save()

  expect(title).toHaveAccessibleDescription('Enter a title')
  expect(update).not.toHaveBeenCalled()
})

it('saves the pending game of its owner through their own endpoint', async () => {
  loadGame.mockReturnValue({ ...storedGame, imageUrl: null })
  await openForm(OWNER)
  fireEvent.click(screen.getByRole('switch', { name: 'Adult content (18+)' }))
  fireEvent.click(screen.getByRole('button', { name: 'Search images' }))
  fireEvent.click(screen.getByRole('button', { name: /without IGDB$/ }))
  save()

  await waitFor(() =>
    expect(updateOwnPendingGame).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ imageUrl: NEW_IMAGE, isErotic: true }),
    ),
  )
  expect(update).not.toHaveBeenCalled()
})

it('shows owners which image address the server would refuse', async () => {
  await openForm(OWNER)
  fireEvent.click(screen.getByRole('radio', { name: 'Banner' }))
  save()

  expect(screen.getByLabelText('Cover address')).toHaveAccessibleDescription(
    /Choose an image from a search/,
  )
  expect(updateOwnPendingGame).not.toHaveBeenCalled()
})

it('uses one image for all three', async () => {
  await openForm()
  fireEvent.click(screen.getByRole('button', { name: 'Use for all three' }))
  save()

  await waitFor(() =>
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        imageUrl: OTHER_IMAGE,
        boxartUrl: OTHER_IMAGE,
        bannerUrl: OTHER_IMAGE,
      }),
    ),
  )
})

it.each([
  ['a visitor of a pending game', { ...OWNER, id: 'user-2' }, ApprovalStatus.PENDING],
  ['the owner of an approved game', OWNER, ApprovalStatus.APPROVED],
  [
    'a moderator who may not edit games',
    { ...MODERATOR, id: 'user-2', permissions: [] },
    ApprovalStatus.PENDING,
  ],
])('offers no editing to %s', async (_name, viewer, status) => {
  loadGame.mockReturnValue({ ...storedGame, status })
  renderPage(viewer)

  await waitFor(() => expect(loadGame).toHaveBeenCalled())
  expect(screen.queryByRole('button', { name: 'More for this game' })).not.toBeInTheDocument()
})

it('stays open and locked while saving, then closes', async () => {
  const saving = Promise.withResolvers<unknown>()
  update.mockReturnValue(saving.promise)
  await openForm()
  save()

  await waitFor(() => expect(screen.getByLabelText('Title')).toBeDisabled())
  expect(screen.getByLabelText('Cover address')).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Search images' })).toBeDisabled()
  pressEscape()
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.getByRole('dialog', { name: 'Edit game' })).toBeInTheDocument()

  await act(async () => saving.resolve(storedGame))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('keeps the changes for another try when saving fails', async () => {
  update.mockImplementationOnce(() => {
    throw new Error('Image host not allowed')
  })
  await openForm()
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Bayonetta 2' } })
  save()

  expect(await screen.findByRole('alert')).toHaveTextContent('Image host not allowed')
  expect(screen.getByLabelText('Title')).toBeEnabled()
  expect(screen.getByLabelText('Title')).toHaveValue('Bayonetta 2')
  save()
  await waitFor(() => expect(update).toHaveBeenCalledTimes(2))
})

it('reopens with the saved values before the game is loaded again', async () => {
  await openForm()
  update.mockReturnValue({ ...storedGame, imageUrl: NEW_IMAGE })
  loadGame.mockReturnValue(new Promise(() => {}))
  save()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  await openDialog()
  expect(screen.getByLabelText('Cover address')).toHaveValue(NEW_IMAGE)
})
