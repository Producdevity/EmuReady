import { useState } from 'react'
import {
  type AdminApiKey,
  formatLimit,
  getKeyName,
  getKeyStart,
  getKeyStatus,
  hasOwnLimits,
} from '@/app/admin/api-access/api-key'
import { getLastWeeks, getThisMonth } from '@/app/admin/api-access/usage-windows'
import { AdminErrorState, PlainDetails } from '@/components/admin'
import { Badge, BarChart, Button, Card, DetailRow, LocalizedDate, Skeleton } from '@/components/ui'
import { API_KEY_LIMITS } from '@/data/constants'
import { api } from '@/lib/api'
import { formatCountLabel } from '@/utils/text'
import { ApiUsagePeriod } from '@orm'

const WEEKS = 12
const weekFormat = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

interface Props {
  apiKey: AdminApiKey
  isBusy: boolean
  onReplace: () => void
  onRevoke: () => void
}

export function KeyDetails(props: Props) {
  const { apiKey } = props
  const [now] = useState(() => new Date())
  const status = getKeyStatus(apiKey)
  const isCounted = !apiKey.isSystemKey
  const input = { id: apiKey.id, limit: API_KEY_LIMITS.USAGE_SERIES_LIMIT }
  const weeksQuery = api.apiKeys.usage.useQuery(
    { ...input, period: ApiUsagePeriod.WEEK },
    { enabled: isCounted },
  )
  const monthsQuery = api.apiKeys.usage.useQuery(
    { ...input, period: ApiUsagePeriod.MONTH },
    { enabled: isCounted },
  )
  const weeks = weeksQuery.data && getLastWeeks(weeksQuery.data, WEEKS, now)
  const thisMonth = monthsQuery.data && getThisMonth(monthsQuery.data, now)
  const describeUse = (used: number | undefined, limit: number) =>
    limit > 0 ? `${used?.toLocaleString('en') ?? '...'} of ${formatLimit(limit)}` : 'No limit'

  return (
    <Card>
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto min-w-0 text-section wrap-anywhere">{getKeyName(apiKey)}</h2>
        <Badge state={status.state}>{status.label}</Badge>
      </header>
      {isCounted && (
        <section className="mt-4.5">
          <h3 className="mb-3 font-semibold">{`Requests per week, last ${WEEKS} weeks`}</h3>
          {weeksQuery.error && !weeks ? (
            <AdminErrorState
              title="The chart could not be loaded"
              error={weeksQuery.error}
              onRetry={() => void weeksQuery.refetch()}
            />
          ) : !weeks ? (
            <Skeleton className="h-44 w-full" />
          ) : (
            <BarChart
              bars={weeks.map((week) => {
                const start = weekFormat.format(week.start)
                return {
                  key: week.start.toISOString(),
                  value: week.count,
                  label: `Week of ${start}: ${formatCountLabel('request', week.count)}`,
                  tick: start,
                }
              })}
            />
          )}
        </section>
      )}
      <PlainDetails className="mt-4">
        {hasOwnLimits(apiKey) ? (
          <>
            <DetailRow label="This month">{describeUse(thisMonth, apiKey.monthlyQuota)}</DetailRow>
            <DetailRow label="This week">
              {describeUse(weeks?.at(-1)?.count, apiKey.weeklyQuota)}
            </DetailRow>
            <DetailRow label="Limit per minute">{formatLimit(apiKey.burstQuota)}</DetailRow>
          </>
        ) : (
          <DetailRow label="Limit">Normal limit per IP address or user</DetailRow>
        )}
        <DetailRow label="Requests in total">{apiKey.requestCount.toLocaleString('en')}</DetailRow>
        <DetailRow label="Last used">
          {apiKey.lastUsedAt ? (
            <LocalizedDate date={apiKey.lastUsedAt} format="dateTime" />
          ) : (
            'Never'
          )}
        </DetailRow>
        <DetailRow label="Expires">
          {apiKey.expiresAt ? <LocalizedDate date={apiKey.expiresAt} format="date" /> : 'Never'}
        </DetailRow>
        <DetailRow label="Added">
          <LocalizedDate date={apiKey.createdAt} format="date" />
        </DetailRow>
        <DetailRow label="Starts with">
          <code className="text-sm">{getKeyStart(apiKey)}</code>
        </DetailRow>
      </PlainDetails>
      {!apiKey.revokedAt && (
        <div className="mt-5 flex flex-wrap gap-3">
          <Button variant="secondary" isBusy={props.isBusy} onClick={props.onReplace}>
            Replace key
          </Button>
          <Button variant="danger" isBusy={props.isBusy} onClick={props.onRevoke}>
            Revoke key
          </Button>
        </div>
      )}
    </Card>
  )
}
