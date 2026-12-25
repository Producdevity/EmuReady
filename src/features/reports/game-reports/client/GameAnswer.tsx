'use client'

import { Skeleton } from '@/components/ui'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { GameAnswerCard } from './GameAnswerCard'
import { UntestedGame } from './UntestedGame'
import { useGameFacets } from './useGameFacets'
import { useMyGameDevices } from './useMyGameDevices'

const NO_DEVICES: [] = []

interface Props {
  gameId: string
}

/** How the game runs on the filtered device or else the viewer's own, with what and with which settings. */
export function GameAnswer(props: Props) {
  const { gameId } = props
  const { state, query: facetsQuery, facets, type } = useGameFacets(gameId)
  const myDevices = useMyGameDevices(facets?.handheld.devices ?? NO_DEVICES)

  const filteredId = state.deviceIds.length === 1 ? state.deviceIds[0] : undefined
  const deviceId = type === 'handheld' ? (filteredId ?? myDevices.mainId) : undefined
  const isDeviceKnown = type === 'pc' || filteredId !== undefined || !myDevices.isPending
  const hasReports = Boolean(facets?.[type].total)

  const answerQuery = api.gameReports.answer.useQuery(
    { gameId, type, deviceId },
    {
      enabled: hasReports && isDeviceKnown,
      placeholderData: (previous, previousQuery) =>
        previousQuery?.queryKey[1]?.input?.gameId === gameId ? previous : undefined,
    },
  )

  if (facets && !hasReports) {
    return <UntestedGame gameId={gameId} type={type} facets={facets} onTypeChange={state.setType} />
  }
  if (facetsQuery.isError || answerQuery.isError || answerQuery.data === null) return null
  if (!answerQuery.data) return <Skeleton className="h-119 rounded-card desk:h-52.5" />

  return (
    <div
      className={cn('transition-opacity', answerQuery.isPlaceholderData && 'opacity-60')}
      aria-busy={answerQuery.isPlaceholderData}
    >
      <GameAnswerCard answer={answerQuery.data} type={type} state={state} />
    </div>
  )
}
