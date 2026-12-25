import { canSeeVotes, type UserProfile, type Viewer } from '@/app/users/[id]/user-profile'
import { type UserPageTab, type useUserPageState } from '@/app/users/[id]/useUserPageState'
import { WIDE_QUERY } from '@/components/catalog/CatalogLayout'
import { SavedReportsBrowser } from '@/components/listings/SavedReportsBrowser'
import { SegmentedTabs } from '@/components/ui'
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

  const isTabShown = savedQuery.isPending || tabs.some((tab) => tab.id === state.tab)
  const activeTab = isTabShown ? state.tab : 'listings'

  return (
    <section aria-label="Reports and votes" className="min-w-0">
      <SegmentedTabs
        tabs={isWide ? tabs : tabs.map(({ id, label }) => ({ id, label }))}
        activeTab={activeTab}
        onTabChange={state.setTab}
        className="mb-4 max-sm:w-full"
      />
      {activeTab === 'bookmarks' ? (
        saved && (
          <SavedReportsBrowser
            userId={user.id}
            ownProfile={isOwnPage}
            handheldCount={saved.listingBookmarks}
            pcCount={saved.pcListingBookmarks}
          />
        )
      ) : (
        <UserReports user={user} tab={activeTab} state={state} />
      )}
    </section>
  )
}
