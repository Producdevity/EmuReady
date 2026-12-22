import { keepPreviousData } from '@tanstack/react-query'
import { type ClientUsagePeriod } from '@/features/api-access/client-usage/shared/client-usage.schemas'
import { api } from '@/lib/api'
import { ApiClientEndpointRows } from './ApiClientEndpointRows'
import { UsageList } from './UsageList'
import { UsageRow } from './UsageRow'
import { useShowMoreLimit } from './useShowMoreLimit'

interface Props {
  headingId: string
  period: ClientUsagePeriod
}

export function ApiClientUsageByApp(props: Props) {
  const { limit, canShowMore, showMore } = useShowMoreLimit(String(props.period))
  const query = api.apiClientUsage.clients.useQuery(
    { period: props.period, limit },
    { placeholderData: keepPreviousData },
  )

  return (
    <UsageList
      labelledBy={props.headingId}
      columnLabel="App"
      noun="apps"
      level="client"
      query={query}
      emptyTitle="No API calls counted yet."
      canShowMore={canShowMore}
      onShowMore={showMore}
      renderRow={(usage) => (
        <UsageRow key={usage.client} level="client" label={usage.client} usage={usage}>
          <ApiClientEndpointRows client={usage.client} period={props.period} />
        </UsageRow>
      )}
    />
  )
}
