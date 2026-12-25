import { AdminErrorState } from '@/components/admin'
import { BarChart, Card, Section, Skeleton } from '@/components/ui'
import { DAILY_COUNT_DAYS } from '@/features/reports/daily-counts/shared/daily-counts.schemas'
import { api } from '@/lib/api'
import { formatCountLabel } from '@/utils/text'

const dayFormat = new Intl.DateTimeFormat('en', { day: 'numeric', timeZone: 'UTC' })
const dateFormat = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})

export function ReportsPerDay() {
  const daysQuery = api.activity.reportsPerDay.useQuery()
  const days = daysQuery.data
  const highest = days?.reduce((best, day) => (day.count > best.count ? day : best), {
    date: '',
    count: 0,
  })

  return (
    <Section title={`Reports per day, last ${DAILY_COUNT_DAYS} days`}>
      <Card>
        {daysQuery.error && !days ? (
          <AdminErrorState
            title="The chart could not be loaded"
            message={daysQuery.error.message}
            onRetry={() => void daysQuery.refetch()}
          />
        ) : !days || !highest ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          <>
            <BarChart
              bars={days.map((day) => ({
                key: day.date,
                value: day.count,
                label: `${dateFormat.format(new Date(day.date))}: ${formatCountLabel('report', day.count)}`,
                tick: dayFormat.format(new Date(day.date)),
              }))}
            />
            <p className="mt-3 text-sm text-soft">
              {highest.count > 0
                ? `Highest: ${highest.count.toLocaleString('en')} on ${dateFormat.format(new Date(highest.date))}.`
                : 'No reports in these days.'}
            </p>
          </>
        )}
      </Card>
    </Section>
  )
}
