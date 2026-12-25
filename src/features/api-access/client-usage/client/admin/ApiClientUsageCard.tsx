import { useState } from 'react'
import { AdminToolbar } from '@/components/admin'
import { FilterSelect } from '@/components/ui'
import {
  CLIENT_USAGE_PERIODS,
  DEFAULT_CLIENT_USAGE_PERIOD,
  MAX_ENDPOINT_SEARCH_LENGTH,
} from '@/features/api-access/client-usage/shared/client-usage.constants'
import { useUrlParams } from '@/hooks/useUrlParams'
import { ApiClientUsageByApp } from './ApiClientUsageByApp'
import { ApiClientUsageByEndpoint } from './ApiClientUsageByEndpoint'

const HEADING_ID = 'api-client-usage'
const VIEW_PARAM = 'usageView'
const PERIOD_PARAM = 'usageDays'

const VIEW_OPTIONS = [
  { value: 'apps', label: 'By app' },
  { value: 'endpoints', label: 'By endpoint' },
] as const

const PERIOD_OPTIONS = CLIENT_USAGE_PERIODS.map((days) => ({
  value: String(days),
  label: `${days} days`,
}))

function toPeriod(value: string | null) {
  return CLIENT_USAGE_PERIODS.find((days) => String(days) === value) ?? DEFAULT_CLIENT_USAGE_PERIOD
}

export function ApiClientUsageCard() {
  const { params, changeParams } = useUrlParams()
  const view = params.get(VIEW_PARAM) === 'endpoints' ? 'endpoints' : 'apps'
  const period = toPeriod(params.get(PERIOD_PARAM))
  const [search, setSearch] = useState('')

  function changeParam(key: string, value: string, defaultValue: string) {
    changeParams((next) => {
      if (value === defaultValue) next.delete(key)
      else next.set(key, value)
    })
  }

  return (
    <section aria-labelledby={HEADING_ID}>
      <h2 id={HEADING_ID} className="sr-only">
        {view === 'apps' ? 'Apps using the API' : 'Endpoints and the apps that call them'}
      </h2>
      <AdminToolbar
        search={
          view === 'endpoints'
            ? {
                value: search,
                onChange: (value) => setSearch(value.slice(0, MAX_ENDPOINT_SEARCH_LENGTH)),
                label: 'Search endpoints',
              }
            : undefined
        }
      >
        <FilterSelect
          label="Show"
          options={VIEW_OPTIONS}
          value={view}
          onChange={(value) => changeParam(VIEW_PARAM, value, 'apps')}
        />
        <FilterSelect
          label="Period"
          options={PERIOD_OPTIONS}
          value={String(period)}
          onChange={(value) =>
            changeParam(PERIOD_PARAM, value, String(DEFAULT_CLIENT_USAGE_PERIOD))
          }
        />
      </AdminToolbar>
      {view === 'apps' ? (
        <ApiClientUsageByApp headingId={HEADING_ID} period={period} />
      ) : (
        <ApiClientUsageByEndpoint headingId={HEADING_ID} period={period} search={search} />
      )}
      <p className="mt-4 text-sm text-soft">
        {`API calls in the last ${period} days. Apps go by the name in their User-Agent, partner websites by their address. Calls of this website are not counted.`}
      </p>
    </section>
  )
}
