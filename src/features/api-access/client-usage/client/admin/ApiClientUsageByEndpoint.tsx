import { keepPreviousData } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { Input } from '@/components/ui'
import { UI_CONSTANTS } from '@/data/constants'
import { MAX_ENDPOINT_SEARCH_LENGTH } from '@/features/api-access/client-usage/shared/client-usage.constants'
import { type ClientUsagePeriod } from '@/features/api-access/client-usage/shared/client-usage.schemas'
import useDebouncedValue from '@/hooks/useDebouncedValue'
import { api } from '@/lib/api'
import { ApiEndpointClientRows } from './ApiEndpointClientRows'
import { UsageList } from './UsageList'
import { UsageRow } from './UsageRow'
import { useShowMoreLimit } from './useShowMoreLimit'

interface Props {
  headingId: string
  period: ClientUsagePeriod
}

export function ApiClientUsageByEndpoint(props: Props) {
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search.trim(), UI_CONSTANTS.DEBOUNCE_DELAY)
  const { limit, canShowMore, showMore } = useShowMoreLimit(`${props.period}:${debouncedSearch}`)
  const query = api.apiClientUsage.usedEndpoints.useQuery(
    { period: props.period, search: debouncedSearch, limit },
    { placeholderData: keepPreviousData },
  )

  return (
    <>
      <Input
        type="search"
        aria-label="Search endpoints"
        placeholder="Search endpoints"
        maxLength={MAX_ENDPOINT_SEARCH_LENGTH}
        leftIcon={<Search className="size-4" aria-hidden />}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="mb-4 max-w-md"
      />
      <UsageList
        labelledBy={props.headingId}
        columnLabel="Endpoint"
        noun="endpoints"
        level="listedEndpoint"
        query={query}
        emptyTitle="No API calls counted yet."
        hasSearch={debouncedSearch !== ''}
        canShowMore={canShowMore}
        onShowMore={showMore}
        renderRow={(usage) => (
          <UsageRow
            key={usage.endpoint}
            level="listedEndpoint"
            label={usage.endpoint}
            usage={usage}
          >
            <ApiEndpointClientRows endpoint={usage.endpoint} period={props.period} />
          </UsageRow>
        )}
      />
    </>
  )
}
