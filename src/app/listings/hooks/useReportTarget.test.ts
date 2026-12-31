import { act, renderHook } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { expect, it } from 'vitest'
import { type EmulatorChoice } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { type GameChoice } from '@/features/games/client/hooks/useGameOptions'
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

function mount() {
  return renderHook(() => {
    const form = useForm({ defaultValues: { gameId: '', emulatorId: '' } })
    const target = useReportTarget({
      initial: { game: null, emulator: null },
      getEmulatorFor: () => null,
      onGameChange: (gameId) => form.setValue('gameId', gameId),
      onEmulatorChange: (emulatorId) => form.setValue('emulatorId', emulatorId),
    })
    return { ...target, getValues: form.getValues }
  })
}

it.each([
  [
    'it does not run the system of another game',
    game('game-2', 'Other', { id: 'system-2', name: 'Other' }),
  ],
  ['the game is cleared', null],
])('clears the emulator when %s', (_, nextGame) => {
  const { result } = mount()
  act(() => result.current.selectGame(game('game-1')))
  act(() => result.current.selectEmulator(emulator))
  expect(result.current.getValues('emulatorId')).toBe('emulator-1')
  act(() => result.current.selectGame(nextGame))
  expect(result.current.emulator).toBeNull()
  expect(result.current.getValues()).toEqual({ gameId: nextGame?.id ?? '', emulatorId: '' })
})

it('keeps the emulator when it also runs the next game', () => {
  const { result } = mount()
  act(() => result.current.selectGame(game('game-1')))
  act(() => result.current.selectEmulator(emulator))
  act(() => result.current.selectGame(game('game-2')))
  expect(result.current.getValues()).toEqual({ gameId: 'game-2', emulatorId: 'emulator-1' })
})
