import { LocalizedDate } from '@/components/ui'
import { type Props } from './UserBanStatus'

export function UserBanStatusDetails(props: Props) {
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
