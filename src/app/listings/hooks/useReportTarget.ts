import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { type EmulatorChoice } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { type GameChoice } from '@/features/games/client/hooks/useGameOptions'
import { api } from '@/lib/api'

interface Params {
  gameIdFromUrl: string | null
  /** The choices of an opened draft. */
  initial?: { game: GameChoice | null; emulator: EmulatorChoice | null }
  /** The emulator a newly chosen game starts with, when the current one does not run it. */
  getEmulatorFor?: (game: GameChoice) => EmulatorChoice | null
  onGameChange: (gameId: string) => void
  onEmulatorChange: (emulatorId: string) => void
}

export function useReportTarget(params: Params) {
  const { gameIdFromUrl } = params
  const [game, setGame] = useState<GameChoice | null>(params.initial?.game ?? null)
  const [emulator, setEmulator] = useState<EmulatorChoice | null>(params.initial?.emulator ?? null)
  const preselection = useRef({ gameId: gameIdFromUrl, applied: false })
  const gameQuery = api.games.byId.useQuery(
    { id: gameIdFromUrl ?? '' },
    { enabled: Boolean(gameIdFromUrl) },
  )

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
    return params.getEmulatorFor?.(nextGame) ?? null
  }

  const applyGameFromUrl = useEffectEvent(selectGame)
  const gameFromUrl = gameQuery.data

  useEffect(() => {
    if (preselection.current.gameId !== gameIdFromUrl) {
      preselection.current = { gameId: gameIdFromUrl, applied: false }
    }
    if (!gameFromUrl || gameFromUrl.id !== gameIdFromUrl || preselection.current.applied) return
    preselection.current.applied = true
    applyGameFromUrl(gameFromUrl)
  }, [gameFromUrl, gameIdFromUrl])

  return { game, emulator, selectGame, selectEmulator }
}

export function supportsSystem(emulator: EmulatorChoice, systemId: string) {
  return emulator.systems.some((system) => system.id === systemId)
}
