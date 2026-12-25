import { useEffect, useEffectEvent } from 'react'
import { api } from '@/lib/api'
import { useGameFacets } from './useGameFacets'
import { handheldReportsInput, pcReportsInput } from './useGameReportsState'

/**
 * Asks for the filters and the first page of reports together with the game itself.
 * Without a type in the address it guesses Handheld, which is wrong only for PC-only games.
 */
export function usePrefetchGameReports(gameId: string) {
  const utils = api.useUtils()
  const { state } = useGameFacets(gameId)

  const prefetchFirstPage = useEffectEvent(() => {
    if (state.type === 'pc') void utils.gameReports.pc.prefetch(pcReportsInput(gameId, state))
    else void utils.gameReports.handheld.prefetch(handheldReportsInput(gameId, state))
  })
  useEffect(() => prefetchFirstPage(), [gameId])
}
