import Link from 'next/link'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'

interface Props {
  user: { id: string; name: string | null } | null | undefined
  className?: string
}

/** Leads to the record of the user, or to the public profile without access to records. */
export function AdminUserLink(props: Props) {
  const viewer = api.users.me.useQuery().data
  const canOpenRecord = hasPermission(viewer?.permissions, PERMISSIONS.VIEW_USER_BANS)
  if (!props.user) return <span className="text-soft">Deleted user</span>

  return (
    <Link
      href={`${canOpenRecord ? ADMIN_ROUTES.USERS : '/users'}/${props.user.id}`}
      className={cn('text-accent hover:underline', props.className)}
    >
      {props.user.name ?? 'Unnamed user'}
    </Link>
  )
}
