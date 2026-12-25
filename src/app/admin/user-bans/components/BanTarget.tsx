import Link from 'next/link'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { type useAdminUser } from '@/app/admin/users/useAdminUser'
import { getUserName } from '@/app/admin/utils/user-name'
import { AdminErrorState, AdminNotice } from '@/components/admin'
import { Avatar, ListSkeleton } from '@/components/ui'
import { formatUserRole } from '@/utils/format'
import getErrorMessage from '@/utils/getErrorMessage'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

interface Props {
  query: ReturnType<typeof useAdminUser>
  /** Why this user cannot be banned. */
  obstacle: string | null
}

/** Who gets the ban, with the pages to check first. */
export function BanTarget(props: Props) {
  const { query, obstacle } = props
  const user = query.data
  if (query.error && !user) {
    return (
      <AdminErrorState
        message={getErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    )
  }
  if (user === undefined) return <ListSkeleton rows={1} />
  if (user === null) return <AdminNotice tone="warning" title="This user does not exist." />

  const name = getUserName(user)

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3.5">
        <Avatar name={name} src={user.profileImage} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold wrap-anywhere">{name}</p>
          <p className="text-sm wrap-anywhere text-soft">
            {[user.name && user.email, formatUserRole(user.role)].filter(Boolean).join(', ')}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-sm">
          <Link
            href={`${ADMIN_ROUTES.USERS}/${user.id}`}
            target="_blank"
            className="text-accent hover:underline"
          >
            View record
          </Link>
          <Link
            href={`${ADMIN_ROUTES.VOTE_INVESTIGATION}?userId=${user.id}`}
            target="_blank"
            className="text-accent hover:underline"
          >
            View votes
          </Link>
        </div>
      </div>
      {obstacle ? (
        <AdminNotice tone="warning" title={obstacle} />
      ) : (
        roleIncludesRole(user.role, Role.DEVELOPER) && (
          <AdminNotice tone="warning" title={`${name} has the role ${formatUserRole(user.role)}`}>
            Make sure that this is the right person.
          </AdminNotice>
        )
      )}
    </div>
  )
}
