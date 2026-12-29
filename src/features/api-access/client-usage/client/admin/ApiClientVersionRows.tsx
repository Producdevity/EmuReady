import { type ClientUsagePeriod } from '@/features/api-access/client-usage/shared/client-usage.schemas'
import { api } from '@/lib/api'
import { UsageMessageRow } from './UsageMessageRow'
import { UsageRow } from './UsageRow'

interface Props {
  client: string
  endpoint: string
  period: ClientUsagePeriod
}

export function ApiClientVersionRows(props: Props) {
  const versionsQuery = api.apiClientUsage.versions.useQuery({
    client: props.client,
    endpoint: props.endpoint,
    period: props.period,
  })

  if (!versionsQuery.data) {
    return (
      <UsageMessageRow
        level="version"
        message={
          versionsQuery.isError ? 'The versions could not be loaded.' : 'Loading versions...'
        }
      />
    )
  }

  return versionsQuery.data.map((usage) => (
    <UsageRow
      key={usage.version}
      level="version"
      label={usage.version || 'No version sent'}
      usage={usage}
    />
  ))
}
