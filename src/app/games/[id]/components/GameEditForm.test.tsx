import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { api } from '@/lib/api'
import { createApiWrapper } from '@/test/api'
import { ApprovalStatus, Role } from '@orm'
import { GameEditForm } from './GameEditForm'

vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ user: { id: 'user-1' } }) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/components/ui/image-selectors', () => ({
  ImageSelectorSwitcher: (props: {
    tgdbPlatformId?: number
    onImageSelect: (url: string) => void
  }) => (
    <button onClick={() => props.onImageSelect('https://images.example/new.webp')}>
      Pick image for platform {props.tgdbPlatformId ?? 'any'}
    </button>
  ),
}))

const storedGame = {
  id: 'game-1',
  title: 'Bayonetta',
  systemId: 'system-1',
  system: { name: 'Nintendo Switch', tgdbPlatformId: 4971 },
  imageUrl: 'https://images.example/cover.webp',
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
  vi.resetAllMocks()
  loadGame.mockReturnValue(storedGame)
  update.mockReturnValue(storedGame)
  updateOwnPendingGame.mockReturnValue(storedGame)
})

function GamePage() {
  const gameQuery = api.games.byId.useQuery({ id: 'game-1' })
  return gameQuery.data ? <GameEditForm gameData={gameQuery.data} /> : null
}

async function openForm(role: Role = Role.MODERATOR) {
  render(<GamePage />, {
    wrapper: createApiWrapper({
      'games.byId': loadGame,
      'games.update': update,
      'games.updateOwnPendingGame': updateOwnPendingGame,
      'users.me': () => ({ id: 'user-1', role }),
    }),
  })
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Game' }))
  // The role arrives after the form opens and decides how it saves.
  if (role === Role.MODERATOR) await screen.findByRole('checkbox')
}

function save() {
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
}

function pressEscape() {
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
}

it('saves a removed image as removed', async () => {
  await openForm()
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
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
  fireEvent.click(screen.getByRole('radio', { name: 'Box Art' }))
  fireEvent.click(screen.getByRole('button', { name: 'Search for Box Art' }))
  fireEvent.click(screen.getByRole('button', { name: /^Pick image/ }))

  expect(screen.queryByRole('dialog', { name: 'Select Box Art' })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Box Art URL')).toHaveValue('https://images.example/new.webp')
  save()
  await waitFor(() =>
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        imageUrl: 'https://images.example/cover.webp',
        boxartUrl: 'https://images.example/new.webp',
      }),
    ),
  )
})

it.each([
  [4971, 'Pick image for platform 4971'],
  [null, 'Pick image for platform any'],
])('searches images with the platform %s of the system right away', async (platform, name) => {
  loadGame.mockReturnValue({
    ...storedGame,
    system: { ...storedGame.system, tgdbPlatformId: platform },
  })
  await openForm()
  fireEvent.click(screen.getByRole('button', { name: 'Search for Cover Image' }))

  expect(screen.getByRole('button', { name })).toBeInTheDocument()
})

it('forgets cancelled changes', async () => {
  await openForm()
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Something else' } })
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  fireEvent.click(screen.getByRole('button', { name: 'Edit Game' }))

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

  expect(title).toHaveAccessibleDescription('Title cannot be empty')
  expect(update).not.toHaveBeenCalled()
})

it('lets owners edit their pending game without the moderator options', async () => {
  await openForm(Role.USER)
  save()

  await waitFor(() => expect(updateOwnPendingGame).toHaveBeenCalledOnce())
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  expect(update).not.toHaveBeenCalled()
})

it('stays open and locked while saving, then closes', async () => {
  const saving = Promise.withResolvers<unknown>()
  update.mockReturnValue(saving.promise)
  await openForm()
  save()

  await waitFor(() => expect(screen.getByLabelText('Title')).toBeDisabled())
  expect(screen.getByLabelText('Cover Image URL')).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Search for Cover Image' })).toBeDisabled()
  pressEscape()
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.getByRole('dialog', { name: 'Edit Game' })).toBeInTheDocument()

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
  update.mockReturnValue({ ...storedGame, imageUrl: 'https://images.example/new.webp' })
  loadGame.mockReturnValue(new Promise(() => {}))
  save()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  fireEvent.click(screen.getByRole('button', { name: 'Edit Game' }))
  expect(screen.getByLabelText('Cover Image URL')).toHaveValue('https://images.example/new.webp')
})
