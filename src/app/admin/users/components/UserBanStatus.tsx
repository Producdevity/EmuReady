import { Ban } from 'lucide-react'
import Link from 'next/link'
import { LocalizedDate } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type RouterOutput } from '@/types/trpc'

type BanStatus = RouterOutput['userBans']['checkUserBanStatus']

interface Props {
  status: BanStatus | undefined
  isError: boolean
}

const STATE_STYLES = {
  banned: {
    box: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800',
    icon: 'text-red-600 dark:text-red-400',
  },
  clear: {
    box: 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800',
    icon: 'text-green-600 dark:text-green-400',
  },
  unknown: {
    box: 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700',
    icon: 'text-gray-500 dark:text-gray-400',
  },
} as const

function UserBanStatus(props: Props) {
  const state =
    props.isError || !props.status ? 'unknown' : props.status.isBanned ? 'banned' : 'clear'

  return (
    <div className={cn('p-3 rounded-lg border', STATE_STYLES[state].box)}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
          <Ban className={cn('w-4 h-4', STATE_STYLES[state].icon)} />
          Ban Status
        </span>
        {state === 'banned' && (
          <Link
            href="/admin/user-bans"
            className="text-xs text-red-600 dark:text-red-400 hover:underline"
          >
            Manage Bans
          </Link>
        )}
      </div>
      <UserBanStatusDetails status={props.status} isError={props.isError} />
    </div>
  )
}

function UserBanStatusDetails(props: Props) {
  if (props.isError) {
    return <p className="text-sm text-gray-600 dark:text-gray-400">Ban status unavailable</p>
  }
  if (!props.status) {
    return <p className="text-sm text-gray-600 dark:text-gray-400">Checking ban status</p>
  }
  if (!props.status.isBanned) {
    return <p className="text-sm text-green-900 dark:text-green-100">Account in good standing</p>
  }

  const ban = props.status.ban
  return (
    <div>
      <p className="text-sm font-medium text-red-900 dark:text-red-100 mb-1">Currently Banned</p>
      {ban && (
        <>
          <p className="text-xs text-red-700 dark:text-red-300 mb-1">Reason: {ban.reason}</p>
          <p className="text-xs text-red-700 dark:text-red-300">
            Banned by: {ban.bannedBy ? ban.bannedBy.name || 'Unknown' : 'Deleted account'}
          </p>
          {ban.expiresAt && (
            <p className="text-xs text-red-700 dark:text-red-300">
              Expires: <LocalizedDate date={new Date(ban.expiresAt)} format="date" />
            </p>
          )}
        </>
      )}
    </div>
  )
}

export default UserBanStatus
