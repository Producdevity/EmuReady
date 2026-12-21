import { api } from '@/lib/api'
import { ApiClientVersionRows } from './ApiClientVersionRows'
import { UsageMessageRow } from './UsageMessageRow'
import { UsageRow } from './UsageRow'

interface Props {
  client: string
}

export function ApiClientEndpointRows(props: Props) {
  const endpointsQuery = api.apiClientUsage.endpoints.useQuery({ client: props.client })

  if (!endpointsQuery.data) {
    return (
      <UsageMessageRow
        level="endpoint"
        message={endpointsQuery.isError ? 'Endpoints could not load.' : 'Loading endpoints...'}
      />
    )
  }

  return endpointsQuery.data.map((usage) => (
    <UsageRow key={usage.endpoint} level="endpoint" label={usage.endpoint} usage={usage}>
      <ApiClientVersionRows client={props.client} endpoint={usage.endpoint} />
    </UsageRow>
  ))
}
