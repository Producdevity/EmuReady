import { type ClientUsagePeriod } from '@/features/api-access/client-usage/shared/client-usage.schemas'
import { api } from '@/lib/api'
import { ApiClientVersionRows } from './ApiClientVersionRows'
import { UsageMessageRow } from './UsageMessageRow'
import { UsageRow } from './UsageRow'

interface Props {
  client: string
  period: ClientUsagePeriod
}

export function ApiClientEndpointRows(props: Props) {
  const endpointsQuery = api.apiClientUsage.endpoints.useQuery({
    client: props.client,
    period: props.period,
  })

  if (!endpointsQuery.data) {
    return (
      <UsageMessageRow
        level="endpoint"
        message={
          endpointsQuery.isError ? 'The endpoints could not be loaded.' : 'Loading endpoints...'
        }
      />
    )
  }

  return endpointsQuery.data.map((usage) => (
    <UsageRow key={usage.endpoint} level="endpoint" label={usage.endpoint} usage={usage}>
      <ApiClientVersionRows client={props.client} endpoint={usage.endpoint} period={props.period} />
    </UsageRow>
  ))
}
