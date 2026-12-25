import { useState } from 'react'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { getUserName } from '@/app/admin/utils/user-name'
import { AdminErrorState } from '@/components/admin'
import { Avatar, Button, List, ListRow, ListSkeleton, LocalizedDate } from '@/components/ui'
import { api } from '@/lib/api'

const SHOWN = 5

interface Props {
  badgeId: string
}

export function BadgeUsers(props: Props) {
  const query = api.badges.byId.useQuery({ id: props.badgeId })
  const [showsAll, setShowsAll] = useState(false)
  const holders = query.data?.userBadges
  const shown = showsAll ? holders : holders?.slice(0, SHOWN)

  return (
    <section className="mt-6.5">
      <h3 className="mb-3 font-semibold">Users with this badge</h3>
      {query.error && !holders ? (
        <AdminErrorState
          title="The users could not be loaded"
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      ) : !holders || !shown ? (
        <ListSkeleton rows={3} />
      ) : holders.length === 0 ? (
        <p className="text-soft">Nobody has this badge.</p>
      ) : (
        <List surface="flat" aria-label="Users with this badge" className="bg-well">
          {shown.map(({ id, user, assignedAt, assignedByUser }) => (
            <ListRow
              key={id}
              title={user.name ?? user.email}
              detail={
                <>
                  <span>{`Given by ${assignedByUser ? getUserName(assignedByUser) : 'a deleted account'}, `}</span>
                  <LocalizedDate date={assignedAt} format="date" />
                </>
              }
              leading={<Avatar name={user.name ?? user.email} />}
              href={`${ADMIN_ROUTES.USERS}/${user.id}`}
            />
          ))}
        </List>
      )}
      {holders && !showsAll && holders.length > SHOWN && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => setShowsAll(true)}>
          {`Show all ${holders.length} users`}
        </Button>
      )}
    </section>
  )
}
