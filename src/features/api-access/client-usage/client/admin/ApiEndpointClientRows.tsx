import { keepPreviousData } from '@tanstack/react-query'
import { type ClientUsagePeriod } from '@/features/api-access/client-usage/shared/client-usage.schemas'
import { api } from '@/lib/api'
import { ApiClientVersionRows } from './ApiClientVersionRows'
import { UsageLimitRow } from './UsageLimitRow'
import { UsageMessageRow } from './UsageMessageRow'
import { UsageRow } from './UsageRow'
import { useShowMoreLimit } from './useShowMoreLimit'

interface Props {
  endpoint: string
  period: ClientUsagePeriod
}

export function ApiEndpointClientRows(props: Props) {
  const { limit, canShowMore, showMore } = useShowMoreLimit(`${props.endpoint}:${props.period}`)
  const clientsQuery = api.apiClientUsage.endpointClients.useQuery(
    { endpoint: props.endpoint, period: props.period, limit },
    { placeholderData: keepPreviousData },
  )

  if (!clientsQuery.data) {
    return (
      <UsageMessageRow
        level="endpointClient"
        message={clientsQuery.isError ? 'The apps could not be loaded.' : 'Loading apps...'}
      />
    )
  }

  const { items, total } = clientsQuery.data

  return (
    <>
      {items.map((usage) => (
        <UsageRow key={usage.client} level="endpointClient" label={usage.client} usage={usage}>
          <ApiClientVersionRows
            client={usage.client}
            endpoint={props.endpoint}
            period={props.period}
          />
        </UsageRow>
      ))}
      {total > items.length ? (
        <UsageLimitRow
          level="endpointClient"
          noun="apps"
          shown={items.length}
          total={total}
          canShowMore={canShowMore}
          isLoading={clientsQuery.isFetching}
          onShowMore={showMore}
        />
      ) : null}
    </>
  )
}
