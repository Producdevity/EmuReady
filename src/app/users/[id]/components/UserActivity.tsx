import Link from 'next/link'
import { canSeeVotes, type UserProfile, type Viewer } from '@/app/users/[id]/user-profile'
import { type UserPageTab, type useUserPageState } from '@/app/users/[id]/useUserPageState'
import { WIDE_QUERY } from '@/components/catalog/CatalogLayout'
import { SavedReportsBrowser } from '@/components/listings/SavedReportsBrowser'
import { Button, Card, ListSkeleton, SegmentedTabs } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { useMediaQuery } from '@/hooks'
import { api } from '@/lib/api'
import { UserReports } from './UserReports'

interface Props {
  user: UserProfile
  viewer: Viewer
  state: ReturnType<typeof useUserPageState>
}

export function UserActivity(props: Props) {
  const { user, state } = props
  const isWide = useMediaQuery(WIDE_QUERY)
  const isOwnPage = props.viewer?.id === user.id
  const savedQuery = api.bookmarks.getCounts.useQuery({ userId: user.id })
  const saved = savedQuery.data?.visibility === 'visible' ? savedQuery.data.counts : null
  const savedCount = saved ? saved.listingBookmarks + saved.pcListingBookmarks : 0

  const tabs: { id: UserPageTab; label: string; count: number }[] = [
    { id: 'listings', label: 'Handheld', count: user._count.listings },
    { id: 'pcListings', label: 'PC', count: user._count.pcListings },
  ]
  if (canSeeVotes(user, props.viewer)) {
    tabs.push({ id: 'votes', label: 'Votes', count: user._count.votes })
  }
  if (savedCount > 0) tabs.push({ id: 'bookmarks', label: 'Saved', count: savedCount })

  const defaultTab =
    user._count.listings === 0 && user._count.pcListings > 0 ? 'pcListings' : 'listings'
  const isTabShown = savedQuery.isPending || tabs.some((tab) => tab.id === state.tab)
  const activeTab = (isTabShown && state.tab) || defaultTab

  if (!savedQuery.isPending && tabs.every((tab) => tab.count === 0)) {
    return (
      <Card className="self-start desk:p-8">
        <h2 className="text-section">No reports</h2>
        <p className="mt-1 text-soft">
          {isOwnPage
            ? 'You have not added a Compatibility Report.'
            : `${user.name ?? 'This user'} has not added a Compatibility Report.`}
        </p>
        <Button asChild variant="secondary" className="mt-5 max-sm:w-full">
          <Link href={REPORT_KINDS.handheld.path}>View all reports</Link>
        </Button>
      </Card>
    )
  }

  const tabBar = (
    <SegmentedTabs
      tabs={isWide ? tabs : tabs.map(({ id, label }) => ({ id, label }))}
      activeTab={activeTab}
      onTabChange={state.setTab}
      className="max-sm:w-full"
    />
  )

  return (
    <section aria-label="Reports and votes" className="min-w-0">
      {activeTab === 'bookmarks' ? (
        <>
          <div className="mb-4">{tabBar}</div>
          {saved ? (
            <SavedReportsBrowser
              userId={user.id}
              ownProfile={isOwnPage}
              handheldCount={saved.listingBookmarks}
              pcCount={saved.pcListingBookmarks}
            />
          ) : (
            <ListSkeleton rows={6} />
          )}
        </>
      ) : (
        <UserReports key={activeTab} user={user} tab={activeTab} state={state} tabBar={tabBar} />
      )}
    </section>
  )
}
