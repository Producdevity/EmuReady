import { AdminErrorState } from '@/components/admin'
import { Card, Section, Skeleton } from '@/components/ui'
import { DAILY_COUNT_DAYS } from '@/features/reports/daily-counts/shared/daily-counts.schemas'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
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
            <ol className="flex h-44 items-end gap-1.5 sm:gap-2.5">
              {days.map((day, index) => {
                const label = `${dateFormat.format(new Date(day.date))}: ${formatCountLabel('report', day.count)}`
                return (
                  <li
                    key={day.date}
                    title={label}
                    className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1.5"
                  >
                    <span className="sr-only">{label}</span>
                    <span
                      aria-hidden
                      className="min-h-0.5 rounded-t-md rounded-b-xs bg-fill"
                      style={{ height: `${(day.count / Math.max(highest.count, 1)) * 100}%` }}
                    />
                    <span
                      aria-hidden
                      className={cn(
                        'text-center text-xs text-soft tabular-nums',
                        index % 2 === 1 && 'invisible',
                      )}
                    >
                      {dayFormat.format(new Date(day.date))}
                    </span>
                  </li>
                )
              })}
            </ol>
            <p className="mt-3 text-sm text-soft">
              {highest.count > 0
                ? `Highest: ${highest.count} on ${dateFormat.format(new Date(highest.date))}.`
                : 'No reports in these days.'}
            </p>
          </>
        )}
      </Card>
    </Section>
  )
}
