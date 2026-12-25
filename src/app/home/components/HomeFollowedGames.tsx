'use client'

import { useUser } from '@clerk/nextjs'
import Link from 'next/link'
import { Cover, EmptyState, List, ListRow, PerformanceBadge, Section } from '@/components/ui'
import { api } from '@/lib/api'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { formatCountLabel } from '@/utils/text'

export function HomeFollowedGames() {
  const { isSignedIn } = useUser()
  const { data } = api.followedGames.news.useQuery(undefined, { enabled: isSignedIn === true })
  const { data: viewer } = api.users.me.useQuery(undefined, { enabled: isSignedIn === true })
  if (!isSignedIn || !data || data.followedCount === 0) return null

  return (
    <Section
      title="Games I follow"
      actions={
        viewer && (
          <Link href={`/users/${viewer.id}`} className="font-semibold text-accent hover:underline">
            {`View all ${data.followedCount.toLocaleString('en')}`}
          </Link>
        )
      }
    >
      {data.games.length > 0 ? (
        <List>
          {data.games.map(({ game, newReportCount, rating }) => (
            <ListRow
              key={game.id}
              href={`/games/${game.id}`}
              leading={<Cover title={game.title} src={getGameImageUrl(game)} size="sm" />}
              title={game.title}
              detail={`${formatCountLabel('new report', newReportCount)} this week`}
              trailing={rating && <PerformanceBadge rank={rating.rank} label={rating.label} />}
            />
          ))}
        </List>
      ) : (
        <EmptyState title="No new reports this week" className="py-8" />
      )}
    </Section>
  )
}
