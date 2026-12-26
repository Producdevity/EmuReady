'use client'

import { SignUpButton, useUser } from '@clerk/nextjs'
import { useState } from 'react'
import { TIME_RANGES, type TimeRange } from '@/app/home/time-ranges'
import {
  Avatar,
  Button,
  EmptyState,
  List,
  ListRow,
  ListSkeleton,
  LoadError,
  Section,
  SegmentedControl,
} from '@/components/ui'
import { HOME_PAGE_LIMITS } from '@/data/constants'
import { api } from '@/lib/api'
import { useLocalizedDate } from '@/utils/date'
import { formatCountLabel } from '@/utils/text'

export function HomeContributors() {
  const { isLoaded, isSignedIn } = useUser()
  const { formatTimeAgo } = useLocalizedDate()
  const [timeRange, setTimeRange] = useState<TimeRange>('thisMonth')
  const contributorsQuery = api.users.topContributorsSummary.useQuery({
    limit: HOME_PAGE_LIMITS.TOP_CONTRIBUTORS,
  })
  const contributors = contributorsQuery.data?.[timeRange] ?? []

  return (
    <Section
      title="Most active users"
      actions={
        <SegmentedControl
          label="Period"
          size="sm"
          options={TIME_RANGES}
          value={timeRange}
          onChange={setTimeRange}
          className="grid basis-full"
        />
      }
    >
      {contributorsQuery.isPending ? (
        <ListSkeleton rows={HOME_PAGE_LIMITS.TOP_CONTRIBUTORS} />
      ) : contributors.length > 0 ? (
        <List>
          {contributors.map((contributor) => (
            <ListRow
              key={contributor.id}
              href={`/users/${contributor.id}`}
              leading={<Avatar name={contributor.name} src={contributor.profileImage} />}
              title={contributor.name ?? 'Anonymous'}
              detail={[
                `${contributor.trustScore.toLocaleString('en')} trust`,
                contributor.contributions.lastContributionAt &&
                  `last report ${formatTimeAgo(contributor.contributions.lastContributionAt)}`,
              ]
                .filter(Boolean)
                .join(', ')}
              trailing={
                <span className="whitespace-nowrap text-soft tabular-nums">
                  {formatCountLabel(
                    'report',
                    contributor.contributions.listings + contributor.contributions.pcListings,
                  )}
                </span>
              }
            />
          ))}
        </List>
      ) : contributorsQuery.isError ? (
        <LoadError
          title="The users could not be loaded"
          error={contributorsQuery.error}
          onRetry={() => contributorsQuery.refetch()}
          isRetrying={contributorsQuery.isRefetching}
          className="py-8"
        />
      ) : (
        <EmptyState title="No reports in this period" className="py-8" />
      )}
      {isLoaded && !isSignedIn && (
        <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2.5">
          <span className="text-soft">You need an account to add reports.</span>
          <SignUpButton>
            <Button size="sm" variant="secondary">
              Create an account
            </Button>
          </SignUpButton>
        </p>
      )}
    </Section>
  )
}
