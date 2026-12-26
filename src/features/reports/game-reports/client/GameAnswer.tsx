import { Skeleton } from '@/components/ui'
import { getPageLoadTime, isSameInput } from '@/hooks/useFirstPage'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { type FirstGamePage } from '@/types/first-pages'
import { type AnswerFilters } from './answer-filters'
import { GameAnswerCard } from './GameAnswerCard'
import { UntestedGame } from './UntestedGame'
import { useGameFacets } from './useGameFacets'
import { useMyGameDevices } from './useMyGameDevices'

interface Props {
  gameId: string
  filters: AnswerFilters
  /** The answer that the server sent with the page. */
  sentAnswer?: FirstGamePage['answer']
}

/** How the game runs on the filtered device or else the viewer's own, with what and with which settings. */
export function GameAnswer(props: Props) {
  const { gameId, filters, sentAnswer } = props
  const { type } = filters
  const { query: facetsQuery, facets } = useGameFacets(gameId)
  const myDevices = useMyGameDevices(facets)

  const filteredId = filters.deviceIds.length === 1 ? filters.deviceIds[0] : undefined
  const deviceId = type === 'handheld' ? (filteredId ?? myDevices.mainId) : undefined
  const isDeviceKnown = type === 'pc' || filteredId !== undefined || !myDevices.isPending
  const hasReports = Boolean(facets?.[type].total)

  const input = { gameId, type, deviceId }
  const answerQuery = api.gameReports.answer.useQuery(input, {
    enabled: hasReports && isDeviceKnown,
    initialData: sentAnswer && isSameInput(sentAnswer.input, input) ? sentAnswer.data : undefined,
    initialDataUpdatedAt: getPageLoadTime,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1]?.input?.gameId === gameId ? previous : undefined,
  })

  if (facets && !hasReports) {
    return (
      <UntestedGame
        gameId={gameId}
        type={type}
        facets={facets}
        onTypeChange={filters.onTypeChange}
      />
    )
  }
  const hasFailed = facetsQuery.isLoadingError || answerQuery.isLoadingError
  if (answerQuery.data === null || hasFailed) return null
  if (!answerQuery.data) return <Skeleton className="h-157 rounded-card desk:h-52.5" />

  return (
    <div
      className={cn('transition-opacity', answerQuery.isPlaceholderData && 'opacity-60')}
      aria-busy={answerQuery.isPlaceholderData}
    >
      <GameAnswerCard answer={answerQuery.data} filters={filters} />
    </div>
  )
}
