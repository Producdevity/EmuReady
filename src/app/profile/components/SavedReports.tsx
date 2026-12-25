import Link from 'next/link'
import { SavedReportsBrowser } from '@/components/listings/SavedReportsBrowser'
import { api } from '@/lib/api'

interface Props {
  userId: string
}

export function SavedReports(props: Props) {
  const counts = api.bookmarks.getCounts.useQuery({ userId: props.userId }).data
  const preferences = api.userPreferences.get.useQuery().data
  const saved = counts?.visibility === 'visible' ? counts.counts : null

  return (
    <>
      <SavedReportsBrowser
        userId={props.userId}
        ownProfile
        handheldCount={saved?.listingBookmarks}
        pcCount={saved?.pcListingBookmarks}
      />
      {preferences && (
        <p className="mt-4 text-sm text-soft">
          {preferences.bookmarksVisible
            ? 'Others can see your saved reports.'
            : 'Only you and moderators can see your saved reports.'}{' '}
          <Link
            href="/profile?tab=privacy"
            className="text-accent underline-offset-4 hover:underline"
          >
            Change in Privacy
          </Link>
        </p>
      )}
    </>
  )
}
