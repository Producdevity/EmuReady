'use client'

import Link from 'next/link'
import { FollowUserButton } from '@/components/social/FollowUserButton'
import { Avatar, Button, EmptyState, List, Section } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { api } from '@/lib/api'
import { formatCountLabel } from '@/utils/text'

const SUGGESTION_COUNT = 5

export function FollowingEmptyState() {
  const contributorsQuery = api.users.topContributorsSummary.useQuery({ limit: SUGGESTION_COUNT })
  const currentUserQuery = api.users.me.useQuery()
  const suggestions = (contributorsQuery.data?.allTime ?? []).filter(
    (contributor) => contributor.id !== currentUserQuery.data?.id,
  )
  const statusesQuery = api.social.getBulkFollowStatuses.useQuery(
    { userIds: suggestions.map((user) => user.id) },
    { enabled: suggestions.length > 0 },
  )
  const statuses = statusesQuery.data?.statuses

  return (
    <div className="space-y-8">
      <EmptyState
        title="No reports from users you follow"
        detail="Follow users to see their new reports here."
        className="rounded-card bg-card-face shadow-raised"
      >
        <Button asChild variant="secondary">
          <Link href={REPORT_KINDS.handheld.path}>View all reports</Link>
        </Button>
      </EmptyState>

      {suggestions.length > 0 && (
        <Section title="Users with many reports">
          <List>
            {suggestions.map((user) => (
              <li
                key={user.id}
                className="relative flex large-text:flex-wrap min-h-16 items-center gap-3.5 px-4 py-3 first:rounded-t-[inherit] last:rounded-b-[inherit] hover:bg-accent/5 desk:px-5"
              >
                <Avatar name={user.name} src={user.profileImage} />
                <div className="min-w-0 flex-1 large-text:min-w-1/2">
                  <Link
                    href={`/users/${user.id}`}
                    className="font-semibold wrap-anywhere after:absolute after:inset-0"
                  >
                    {user.name ?? 'Anonymous'}
                  </Link>
                  <p className="text-sm text-soft tabular-nums">
                    {formatCountLabel(
                      'report',
                      user.contributions.listings + user.contributions.pcListings,
                    )}
                  </p>
                </div>
                {statuses && (
                  <FollowUserButton
                    userId={user.id}
                    userName={user.name}
                    isFollowing={statuses[user.id] ?? false}
                    variant="secondary"
                    size="sm"
                    className="relative"
                  />
                )}
              </li>
            ))}
          </List>
        </Section>
      )}
    </div>
  )
}
