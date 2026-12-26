import Link from 'next/link'
import { type ReactNode } from 'react'
import { Avatar } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { formatUserRole } from '@/utils/format'
import { Role } from '@orm'

type SocialUser = RouterOutput['social']['getFriends']['items'][number]['sender']

interface Props {
  user: SocialUser
  /** Shown instead of the role and trust. */
  detail?: ReactNode
  /** What can be done with this user. */
  children?: ReactNode
}

export function UserListRow(props: Props) {
  const { user } = props
  const trust = user.trustScore.toLocaleString('en')

  return (
    <li className="relative flex large-text:flex-wrap min-h-16 items-center gap-3.5 px-4 py-2.5 first:rounded-t-[inherit] last:rounded-b-[inherit] hover:bg-accent/5 desk:px-5">
      <Avatar name={user.name} src={user.profileImage} />
      <div className="min-w-0 flex-1 large-text:min-w-1/2">
        <Link
          href={`/users/${user.id}`}
          className="font-semibold wrap-anywhere after:absolute after:inset-0"
        >
          {user.name ?? 'Anonymous'}
        </Link>
        <p className="text-sm text-soft">
          {props.detail ??
            (user.role === Role.USER
              ? `Trust ${trust}`
              : `${formatUserRole(user.role)}, trust ${trust}`)}
        </p>
      </div>
      {props.children && <div className="relative flex shrink-0 gap-2">{props.children}</div>}
    </li>
  )
}
