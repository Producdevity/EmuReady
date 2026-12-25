import { useState } from 'react'
import { useSubmitWithHumanVerification } from '@/features/human-verification/client'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterInput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { getGameRefusal, type GameRefusal } from './game-refusal'

type NewGame = Omit<RouterInput['games']['create'], 'humanVerificationToken'>

type Result = { type: 'added'; gameId: string; title: string } | (GameRefusal & { game: NewGame })

export type AddingGame = ReturnType<typeof useAddGame>

export function useAddGame() {
  const utils = api.useUtils()
  const createGame = api.games.create.useMutation()
  const submitWithHumanVerification = useSubmitWithHumanVerification()
  const [result, setResult] = useState<Result | null>(null)
  const [isPending, setIsPending] = useState(false)

  async function addGame(game: NewGame) {
    setIsPending(true)
    try {
      const { id } = await submitWithHumanVerification((humanVerificationToken) =>
        createGame.mutateAsync({ ...game, humanVerificationToken }),
      )
      setResult({ type: 'added', gameId: id, title: game.title })
      void utils.games.get.invalidate()
      void utils.games.checkExistingByNamesAndSystems.invalidate()
    } catch (error) {
      const refusal = getGameRefusal(error)
      if (refusal) setResult({ ...refusal, game })
      else toast.error(getErrorMessage(error, 'The game could not be added'))
    } finally {
      setIsPending(false)
    }
  }

  /** The game that the server found instead of adding this one. */
  function getKnownGameId(title: string, systemId: string | null) {
    if (result?.type !== 'known') return undefined
    const isSame = result.game.title === title && result.game.systemId === systemId
    return isSame ? result.gameId : undefined
  }

  return { addGame, isPending, result, getKnownGameId, reset: () => setResult(null) }
}
