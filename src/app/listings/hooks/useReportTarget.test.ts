import { act, renderHook, waitFor } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { beforeEach, expect, it, vi } from 'vitest'
import { type EmulatorChoice } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { type GameChoice } from '@/features/games/client/hooks/useGameOptions'
import { createApiWrapper, createTestQueryClient } from '@/test/api'
import { ApprovalStatus } from '@orm'
import { useReportTarget } from './useReportTarget'

const system = { id: 'system-1', name: 'System' }
const emulator: EmulatorChoice = {
  id: 'emulator-1',
  name: 'Emulator',
  logo: null,
  systems: [system],
}
function game(id: string, title = id, gameSystem = system): GameChoice {
  return {
    id,
    title,
    status: ApprovalStatus.APPROVED,
    system: gameSystem,
  }
}

const loadGame = vi.fn<(input: unknown) => Promise<GameChoice>>()

function useReportForm(gameIdFromUrl: string | null) {
  const form = useForm({ defaultValues: { gameId: '', emulatorId: '' } })
  const target = useReportTarget({
    gameIdFromUrl,
    onGameChange: (gameId) => form.setValue('gameId', gameId),
    onEmulatorChange: (emulatorId) => form.setValue('emulatorId', emulatorId),
  })
  return { ...target, getValues: form.getValues }
}

function mount(gameIdFromUrl: string | null) {
  const queryClient = createTestQueryClient()
  const hook = renderHook(({ id }) => useReportForm(id), {
    initialProps: { id: gameIdFromUrl },
    wrapper: createApiWrapper({ 'games.byId': loadGame }, queryClient),
  })
  return {
    ...hook,
    openUrl: (id: string | null) => hook.rerender({ id }),
    refetch: () => act(() => queryClient.refetchQueries()),
  }
}

beforeEach(() => {
  loadGame.mockReset().mockImplementation(async (input) => {
    if (typeof input !== 'object' || !input || !('id' in input)) throw new Error('No game ID')
    return game(String(input.id))
  })
})

it('selects the game from the URL once it has loaded', async () => {
  const { result } = mount('game-1')
  expect(result.current.game).toBeNull()
  expect(result.current.getValues('gameId')).toBe('')
  await waitFor(() => expect(result.current.game?.title).toBe('game-1'))
  expect(result.current.getValues('gameId')).toBe('game-1')
})

it('keeps a manual choice when the game from the URL is fetched again', async () => {
  const { result, refetch } = mount('game-1')
  await waitFor(() => expect(result.current.game).not.toBeNull())
  act(() => result.current.selectGame(game('manual')))
  loadGame.mockResolvedValue(game('game-1', 'Renamed'))
  await refetch()
  expect(loadGame).toHaveBeenCalledTimes(2)
  expect(result.current.game?.id).toBe('manual')
  expect(result.current.getValues('gameId')).toBe('manual')
})

it('follows the URL to another game', async () => {
  const { result, openUrl } = mount('game-1')
  await waitFor(() => expect(result.current.game?.id).toBe('game-1'))
  openUrl('game-2')
  expect(result.current.game?.id).toBe('game-1')
  await waitFor(() => expect(result.current.game?.id).toBe('game-2'))
})

it('selects the game again when the URL returns to it', async () => {
  const { result, openUrl } = mount('game-1')
  await waitFor(() => expect(result.current.game).not.toBeNull())
  loadGame.mockReturnValue(new Promise(() => {}))
  openUrl('game-2')
  act(() => result.current.selectGame(game('manual')))
  openUrl('game-1')
  expect(result.current.getValues('gameId')).toBe('game-1')
})

it('loads nothing without a game in the URL', () => {
  const { result } = mount(null)
  expect(loadGame).not.toHaveBeenCalled()
  expect(result.current.game).toBeNull()
})

it.each([
  [
    'it does not run the system of another game',
    game('game-2', 'Other', { id: 'system-2', name: 'Other' }),
  ],
  ['the game is cleared', null],
])('clears the emulator when %s', (_, nextGame) => {
  const { result } = mount(null)
  act(() => result.current.selectGame(game('game-1')))
  act(() => result.current.selectEmulator(emulator))
  expect(result.current.getValues('emulatorId')).toBe('emulator-1')
  act(() => result.current.selectGame(nextGame))
  expect(result.current.emulator).toBeNull()
  expect(result.current.getValues()).toEqual({ gameId: nextGame?.id ?? '', emulatorId: '' })
})

it('keeps the emulator when it also runs the next game', () => {
  const { result } = mount(null)
  act(() => result.current.selectGame(game('game-1')))
  act(() => result.current.selectEmulator(emulator))
  act(() => result.current.selectGame(game('game-2')))
  expect(result.current.getValues()).toEqual({ gameId: 'game-2', emulatorId: 'emulator-1' })
})
