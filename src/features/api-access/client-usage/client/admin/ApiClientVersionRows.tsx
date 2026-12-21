import { api } from '@/lib/api'
import { UsageMessageRow } from './UsageMessageRow'
import { UsageRow } from './UsageRow'

interface Props {
  client: string
  endpoint: string
}

export function ApiClientVersionRows(props: Props) {
  const versionsQuery = api.apiClientUsage.versions.useQuery({
    client: props.client,
    endpoint: props.endpoint,
  })

  if (!versionsQuery.data) {
    return (
      <UsageMessageRow
        level="version"
        message={versionsQuery.isError ? 'Versions could not load.' : 'Loading versions...'}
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
