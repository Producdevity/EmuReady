import { useState } from 'react'
import { type EmulatorChoice } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { type GameChoice } from '@/features/games/client/hooks/useGameOptions'

interface Params {
  initial: { game: GameChoice | null; emulator: EmulatorChoice | null }
  getEmulatorFor: (game: GameChoice) => EmulatorChoice | null
  onGameChange: (gameId: string) => void
  onEmulatorChange: (emulatorId: string) => void
}

export function useReportTarget(params: Params) {
  const [game, setGame] = useState(params.initial.game)
  const [emulator, setEmulator] = useState(params.initial.emulator)

  function selectEmulator(nextEmulator: EmulatorChoice | null) {
    if (nextEmulator?.id === emulator?.id) return
    setEmulator(nextEmulator)
    params.onEmulatorChange(nextEmulator?.id ?? '')
  }

  function selectGame(nextGame: GameChoice | null) {
    if (nextGame?.id === game?.id) return
    setGame(nextGame)
    params.onGameChange(nextGame?.id ?? '')
    selectEmulator(nextGame && getEmulatorFor(nextGame))
  }

  function getEmulatorFor(nextGame: GameChoice) {
    if (emulator && supportsSystem(emulator, nextGame.system.id)) return emulator
    return params.getEmulatorFor(nextGame)
  }

  return { game, emulator, selectGame, selectEmulator }
}

export function supportsSystem(emulator: EmulatorChoice, systemId: string) {
  return emulator.systems.some((system) => system.id === systemId)
}
