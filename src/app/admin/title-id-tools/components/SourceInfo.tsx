import { LocalizedDate } from '@/components/ui'
import { CACHE_DURATIONS } from '@/data/constants'
import { api } from '@/lib/api'
import { type TitleIdProviderInfo } from '@/schemas/titleId'
import { formatCountLabel } from '@/utils/text'

interface Props {
  source: TitleIdProviderInfo
}

export function SourceInfo(props: Props) {
  const { source } = props
  const stats = api.titleIdTools.stats.useQuery(
    { platformId: source.id },
    { enabled: source.supportsStats, staleTime: CACHE_DURATIONS.LONG },
  )

  return (
    <div className="mt-2 text-sm text-soft">
      <p>{source.description}</p>
      {stats.data && (
        <p>
          {stats.data.cacheStatus === 'empty'
            ? 'No titles loaded yet.'
            : formatCountLabel('title', stats.data.totalGames)}
          {stats.data.lastUpdated && (
            <>
              {', updated '}
              <LocalizedDate date={stats.data.lastUpdated} format="timeAgo" />
            </>
          )}
        </p>
      )}
      {stats.isError && <p>The number of titles could not be loaded.</p>}
    </div>
  )
}
