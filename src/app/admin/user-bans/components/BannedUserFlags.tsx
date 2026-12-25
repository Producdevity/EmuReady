import Link from 'next/link'
import { FlagRow } from '@/app/admin/components/FlagRow'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { AdminErrorState } from '@/components/admin'
import { List, ListSkeleton } from '@/components/ui'
import { api } from '@/lib/api'
import getErrorMessage from '@/utils/getErrorMessage'

const SHOWN_FLAGS = 5

interface Props {
  userId: string
}

/** The newest flags on the reports of a banned user. */
export function BannedUserFlags(props: Props) {
  const query = api.listingReports.getUserReports.useQuery({
    userId: props.userId,
    limit: SHOWN_FLAGS,
  })
  const flags = query.data?.reports

  return (
    <section className="mt-6">
      <h3 className="mb-2 font-semibold">
        {query.data ? `Flags on reports, ${query.data.pagination.total}` : 'Flags on reports'}
      </h3>
      {query.error && !flags ? (
        <AdminErrorState
          message={getErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : !flags ? (
        <ListSkeleton rows={2} />
      ) : flags.length === 0 ? (
        <p className="text-soft">Nobody flagged a report of this user.</p>
      ) : (
        <List surface="flat">
          {flags.map((flag) => (
            <FlagRow key={`${flag.listingType}-${flag.id}`} flag={flag} />
          ))}
        </List>
      )}
      {query.data && query.data.pagination.total > SHOWN_FLAGS && (
        <Link
          href={`${ADMIN_ROUTES.USERS}/${props.userId}?tab=flags`}
          className="mt-3 inline-block text-accent hover:underline"
        >
          View all flags
        </Link>
      )}
    </section>
  )
}
