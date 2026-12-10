import { act, fireEvent, render, screen } from '@testing-library/react'
import { type ComponentProps } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { ApprovalStatus, Role } from '@orm'
import { GameEditForm } from './GameEditForm'

const mocks = vi.hoisted(() => ({
  role: 'MODERATOR',
  update: vi.fn(),
  updateOwnPendingGame: vi.fn(),
  onSaved: vi.fn<() => Promise<void>>(),
}))

vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ user: { id: 'user-1' } }) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/components/ui/image-selectors', () => ({
  ImageSelectorSwitcher: (props: { onImageSelect: (url: string) => void }) => (
    <button onClick={() => props.onImageSelect('https://images.example/new.webp')}>
      Pick image
    </button>
  ),
}))
vi.mock('@/lib/api', () => ({
  api: {
    useUtils: () => ({
      games: {
        byId: { invalidate: vi.fn().mockResolvedValue(undefined) },
        get: { invalidate: vi.fn().mockResolvedValue(undefined) },
      },
    }),
    users: { me: { useQuery: () => ({ data: { id: 'user-1', role: mocks.role } }) } },
    systems: { byId: { useQuery: () => ({ data: undefined }) } },
    games: {
      update: {
        useMutation: (options: { onSuccess: () => Promise<void> }) => {
          mocks.onSaved.mockImplementation(options.onSuccess)
          return { mutate: mocks.update, isPending: false, error: null }
        },
      },
      updateOwnPendingGame: {
        useMutation: () => ({
          mutate: mocks.updateOwnPendingGame,
          isPending: false,
          error: null,
        }),
      },
    },
  },
}))

const game = {
  id: 'game-1',
  title: 'Bayonetta',
  systemId: 'system-1',
  system: { name: 'Nintendo Switch' },
  imageUrl: 'https://images.example/cover.webp',
  boxartUrl: null,
  bannerUrl: null,
  isErotic: false,
  submittedBy: 'user-1',
  status: ApprovalStatus.PENDING,
} as ComponentProps<typeof GameEditForm>['gameData']

beforeEach(() => {
  vi.clearAllMocks()
  mocks.role = Role.MODERATOR
})

function openForm() {
  render(<GameEditForm gameData={game} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit Game' }))
}

function save() {
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
}

it('saves a removed image as removed', () => {
  openForm()
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
  save()

  expect(mocks.update).toHaveBeenCalledWith({
    id: 'game-1',
    title: 'Bayonetta',
    systemId: 'system-1',
    imageUrl: null,
    boxartUrl: null,
    bannerUrl: null,
    isErotic: false,
  })
})

it('puts a picked image in the selected field and returns to the form', () => {
  openForm()
  fireEvent.click(screen.getByRole('button', { name: 'Box Art' }))
  fireEvent.click(screen.getByRole('button', { name: 'Search for Box Art' }))
  fireEvent.click(screen.getByRole('button', { name: 'Pick image' }))

  expect(screen.queryByRole('dialog', { name: 'Select Box Art' })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Box Art URL')).toHaveValue('https://images.example/new.webp')
  save()
  expect(mocks.update).toHaveBeenCalledWith(
    expect.objectContaining({
      imageUrl: 'https://images.example/cover.webp',
      boxartUrl: 'https://images.example/new.webp',
    }),
  )
})

it('forgets cancelled changes', () => {
  openForm()
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Something else' } })
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  fireEvent.click(screen.getByRole('button', { name: 'Edit Game' }))

  expect(screen.getByLabelText('Title')).toHaveValue('Bayonetta')
})

it('rejects a title without any text', () => {
  openForm()
  const title = screen.getByLabelText('Title')
  fireEvent.change(title, { target: { value: '   ' } })
  save()

  expect(title).toHaveAccessibleDescription('Title cannot be empty')
  expect(mocks.update).not.toHaveBeenCalled()
})

it('lets owners edit their pending game without the moderator options', () => {
  mocks.role = Role.USER
  openForm()
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  save()

  expect(mocks.updateOwnPendingGame).toHaveBeenCalledOnce()
  expect(mocks.update).not.toHaveBeenCalled()
})

it('closes after saving', async () => {
  openForm()
  await act(() => mocks.onSaved())
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
