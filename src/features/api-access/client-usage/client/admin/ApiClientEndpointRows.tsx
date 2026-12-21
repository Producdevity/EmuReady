import { api } from '@/lib/api'
import { UsageCells } from './UsageCells'

interface Props {
  client: string
}

export function ApiClientEndpointRows(props: Props) {
  const endpointsQuery = api.apiClientUsage.endpoints.useQuery({ client: props.client })

  if (!endpointsQuery.data) {
    return (
      <tr>
        <td colSpan={3} className="py-2 pr-4 pl-10 text-sm text-gray-500 dark:text-gray-400">
          {endpointsQuery.isError ? 'Endpoints could not load.' : 'Loading endpoints...'}
        </td>
      </tr>
    )
  }

  return endpointsQuery.data.map((usage) => (
    <tr key={usage.endpoint} className="bg-gray-50 dark:bg-gray-900/40">
      <th
        scope="row"
        className="py-2 pr-4 pl-10 text-left font-mono text-xs font-normal break-all text-gray-700 dark:text-gray-300"
      >
        {usage.endpoint}
      </th>
      <UsageCells calls={usage.calls} lastCalledOn={usage.lastCalledOn} />
    </tr>
  ))
}
