import { AdminTableContainer, AdminTableNoResults } from '@/components/admin'
import { LoadingSpinner } from '@/components/ui'
import { CLIENT_USAGE_WINDOW_DAYS } from '@/features/api-access/client-usage/shared/client-usage.constants'
import { api } from '@/lib/api'
import { ApiClientEndpointRows } from './ApiClientEndpointRows'
import { UsageRow } from './UsageRow'

const HEADING_ID = 'api-client-usage'
const HEADER_CLASS_NAME =
  'px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-300'

export function ApiClientUsageCard() {
  const clientsQuery = api.apiClientUsage.clients.useQuery()

  return (
    <section className="mt-8">
      <h2 id={HEADING_ID} className="text-lg font-semibold text-gray-900 dark:text-white">
        Apps using the API
      </h2>
      <p className="mt-1 mb-4 text-sm text-gray-600 dark:text-gray-400">
        {`API calls in the last ${CLIENT_USAGE_WINDOW_DAYS} days. Apps are listed by the name in their User-Agent, partner websites by their address. Open one for its endpoints, and an endpoint for the versions that call it. This website's own calls are not counted.`}
      </p>
      <AdminTableContainer>
        {clientsQuery.isPending ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner text="Loading API usage..." />
          </div>
        ) : clientsQuery.isError ? (
          <p className="p-6 text-sm text-red-600 dark:text-red-400">API usage could not load.</p>
        ) : clientsQuery.data.length === 0 ? (
          <AdminTableNoResults hasQuery={false} title="No API calls counted yet." />
        ) : (
          <table
            aria-labelledby={HEADING_ID}
            className="min-w-full divide-y divide-gray-200 dark:divide-gray-700"
          >
            <thead className="bg-gray-50 dark:bg-gray-700/60">
              <tr>
                <th scope="col" className={`${HEADER_CLASS_NAME} text-left`}>
                  App
                </th>
                <th scope="col" className={`${HEADER_CLASS_NAME} text-right`}>
                  Calls
                </th>
                <th scope="col" className={`${HEADER_CLASS_NAME} text-right`}>
                  Last call
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {clientsQuery.data.map((usage) => (
                <UsageRow key={usage.client} level="client" label={usage.client} usage={usage}>
                  <ApiClientEndpointRows client={usage.client} />
                </UsageRow>
              ))}
            </tbody>
          </table>
        )}
      </AdminTableContainer>
    </section>
  )
}
