import { SegmentedControl } from '@/components/ui/form'
import {
  CLIENT_USAGE_PERIODS,
  DEFAULT_CLIENT_USAGE_PERIOD,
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

  function changeParam(key: string, value: string, defaultValue: string) {
    changeParams((next) => {
      if (value === defaultValue) next.delete(key)
      else next.set(key, value)
    })
  }

  return (
    <section className="mt-8">
      <h2 id={HEADING_ID} className="text-lg font-semibold text-gray-900 dark:text-white">
        {view === 'apps' ? 'Apps using the API' : 'Endpoints and the apps that call them'}
      </h2>
      <p className="mt-1 mb-4 text-sm text-gray-600 dark:text-gray-400">
        {`API calls in the last ${period} days. Apps are listed by the name in their User-Agent, partner websites by their address. ${
          view === 'apps'
            ? 'Open an app to see its endpoints, and an endpoint to see which app versions use it.'
            : 'Open an endpoint to see which apps use it, and an app to see its versions.'
        } This website's own calls are not counted.`}
      </p>
      <div className="mb-4 flex flex-wrap gap-3">
        <SegmentedControl
          label="View"
          size="sm"
          options={VIEW_OPTIONS}
          value={view}
          onChange={(value) => changeParam(VIEW_PARAM, value, 'apps')}
        />
        <SegmentedControl
          label="Period"
          size="sm"
          options={PERIOD_OPTIONS}
          value={String(period)}
          onChange={(value) =>
            changeParam(PERIOD_PARAM, value, String(DEFAULT_CLIENT_USAGE_PERIOD))
          }
        />
      </div>
      {view === 'apps' ? (
        <ApiClientUsageByApp headingId={HEADING_ID} period={period} />
      ) : (
        <ApiClientUsageByEndpoint headingId={HEADING_ID} period={period} />
      )}
    </section>
  )
}
